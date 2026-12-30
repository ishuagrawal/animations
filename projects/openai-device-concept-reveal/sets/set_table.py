"""SET C, station two: one end of a solid wood kitchen table.  Scenes 08, 13 (table landings), 14, 19, 20, 21.
Table(state): 'homework' | 'night' | 'dinner' | 'late'
For stills only, the same sets with a method already applied: 'homework_end', 'homework_whip', 'homework_wipe', 'night_jump', 'night_rock', 'late_ajar', 'late_hall', 'late_end'.

SAFE CAMERAS (the film's arcs all stream left, so azimuth falls through a shot; only the last landing of scene 13 rises)
  homework  azimuth -66 .. -120, elevation 26 .. 40, 34 .. 46 cm. The sun stands at azimuth 138: nearer than -66 the table mirrors it and burns out
  night     azimuth -45 .. -135, elevation 20 .. 45
  dinner    azimuth -15 .. -80,  elevation 38 .. 68, up to 64 cm
  late      azimuth -65 .. -130, elevation 20 .. 68
The table runs from x = -64 to 150 and y = -36 to 52. Below 20 degrees you see its far edge, two chairs and the sink run, which are only good out of focus.

MOTION: every method takes seconds (from the moment its docstring names) or a level, and a frame number k to key. k = None only poses.
  homework  page_at(t, k)  page_whip(t, k, view)  sun_at(t, k)      night  pencil_jump(t, k)  fork_at(t, k)
  late      hall_at(openness, k)                                   any    pendant_at(level, k)
The Dots themselves: s.dots[colour].pose(...) and .light(level=...); they stand on SPOTS, the same in 'dinner' and 'late'."""
from base import *
import kitchen as K

# ================================================================== pictures, painted in code
PRE = '''
import cv2
def fbm(w, h, s, seed, o=4, p=.5):
    g = np.random.default_rng(seed); a = np.zeros((h, w), np.float32); t = 0
    for i in range(o):
        k = max(1.01, s/2**i); n = g.random((int(h/k)+4, int(w/k)+4)).astype(np.float32); a += p**i*cv2.resize(n, (int(n.shape[1]*k), int(n.shape[0]*k)), interpolation=cv2.INTER_CUBIC)[:h, :w]; t += p**i
    return a/t
def sst(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def soft(P, n=3, closed=False):
    P = np.asarray(P, float)
    for _ in range(n):
        Q = np.roll(P, -1, 0) if closed else P[1:]; A = P if closed else P[:-1]; R = np.stack([.75*A+.25*Q, .25*A+.75*Q], 1).reshape(-1, 2); P = R if closed else np.vstack([P[:1], R, P[-1:]])
    return P
def walk(P, step):
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; s = np.arange(0, L[-1], step); return np.stack([np.interp(s, L, P[:, 0]), np.interp(s, L, P[:, 1])], -1)
'''
PAGE_CODE = PRE + '''
P = 100; q = lambda c: int(round(c*P)); ink = (38, 38, 42)
def T(x, y, s, size, name='sans', a='lm'): D.text((q(x), q(y)), s, font=font(name, size*P*.0353*1.0), fill=ink, anchor=a)
# the printed sheet (y runs down from the top edge, in cm)
T(1.9, 1.9, 'Name', 12); D.line((q(3.3), q(2.15), q(11.2), q(2.15)), fill=ink, width=3); T(13., 1.9, 'Date', 12); D.line((q(14.2), q(2.15), q(19.6), q(2.15)), fill=ink, width=3)
T(1.9, 3.75, 'Fractions of a whole', 25); D.line((q(1.9), q(4.65), q(19.7), q(4.65)), fill=ink, width=5)
T(1.9, 5.7, '1.   Two friends share one sandwich. Color one half.', 12.5); D.rounded_rectangle((q(7.3), q(6.6), q(14.1), q(9.7)), q(.5), outline=ink, width=6); D.line((q(10.7), q(6.6), q(10.7), q(9.7)), fill=ink, width=5)
T(1.9, 15.1, '2.   Write the fraction for one slice next to each pizza.', 12.5); T(2.72, 15.8, 'Which slice is bigger? Circle it.', 12.5); T(1.9, 11.0, 'I colored', 12.5); D.line((q(3.9), q(11.25), q(6.4), q(11.25)), fill=ink, width=3); T(6.6, 11.0, 'of the sandwich.', 12.5)
def pizza(cx, cy, R, n, a0, seed):
    g = np.random.default_rng(seed)
    for rr, w in ((R, 9), (R-.36, 5)): D.ellipse((q(cx-rr), q(cy-rr), q(cx+rr), q(cy+rr)), outline=ink, width=w)
    for k in range(n): a = a0+k*2*np.pi/n; D.line((q(cx), q(cy), q(cx+R*np.cos(a)), q(cy+R*np.sin(a))), fill=ink, width=8)
    pts = []
    while len(pts) < 13:
        a, d = g.uniform(0, 6.283), (R-.75)*np.sqrt(g.random()); x, y = cx+d*np.cos(a), cy+d*np.sin(a); e = min(abs(d*np.sin(a-(a0+k*2*np.pi/n))) if np.cos(a-(a0+k*2*np.pi/n)) > 0 else 9 for k in range(n))
        if e > .36 and all(np.hypot(x-u, y-v) > .82 for u, v in pts): pts.append((x, y)); D.ellipse((q(x-.27), q(y-.27), q(x+.27), q(y+.27)), outline=ink, width=5, fill=(205, 205, 207)); D.arc((q(x-.15), q(y-.15), q(x+.15), q(y+.15)), 200, 300, fill=ink, width=3)
CX = (4.2, 13.72); FX = (8.55, 18.5); CY = 20.3; pizza(CX[0], CY, 2.75, 3, -np.pi/2, 4); pizza(CX[1], CY, 2.75, 4, -np.pi/2+.0, 9)
for x in FX: D.line((q(x-1.15), q(20.6), q(x+1.15), q(20.6)), fill=(120, 120, 124), width=3)
T(1.9, 25.9, '3.   Turn the page.', 12.5); T(19.7, 27.1, '14', 10, a='rm')
a = np.asarray(im, np.float32)/255; H_, W_ = a.shape[:2]
# toner is not perfectly even
a = 1-(1-a)*(.86+.14*fbm(W, H, 5, 3, 2))[..., None]
# pencil: layers of short passes that only catch the peaks of the paper
grain = fbm(W, H, 5.5, 11, 3, .7); G = np.zeros((H, W), np.float32)
def pencil(pts, w=.10, d=.85, seed=0, passes=2, wob=.03):
    g = np.random.default_rng(seed); w = w*P
    for k in range(passes):
        Q = walk(np.asarray(pts, float)*P, 2.); n = len(Q); t = np.arange(n)*2./P; j = np.stack([np.interp(t, np.arange(0, t[-1]+1.2, .45), g.normal(0, wob*P*(.35 if k == 0 else 1), len(np.arange(0, t[-1]+1.2, .45)))) for _ in range(2)], -1); Q = Q+j; pr = np.interp(t, np.arange(0, t[-1]+2, .7), g.uniform(.62, 1., len(np.arange(0, t[-1]+2, .7)))); pr *= np.clip(np.minimum(np.arange(n), n-np.arange(n))/14.+.35, 0, 1); M = np.zeros((H, W), np.uint8)
        for (x, y), p in zip(Q, pr): cv2.circle(M, (int(x*16), int(y*16)), int(max(1.2, w*.5*(.72+.4*p))*16), int(255*min(1, p*d)), -1, cv2.LINE_AA, 4)
        m = cv2.GaussianBlur(M.astype(np.float32)/255, (0, 0), .8); G[:] = np.maximum(G, 0)+m*sst(.62-.52*m, .80-.40*m, grain)*(1. if k == 0 else .55)
def glyph(P0, x, y, s, **k): pencil(soft(np.asarray(P0, float)*[s*.62, s]+[x, y], 3), **k)
ONE = [(.30, .20), (.52, .0), (.54, .5), (.50, 1.)]; THREE = [(.08, .16), (.45, -.04), (.92, .14), (.70, .42), (.36, .47), (.78, .50), (1.0, .76), (.60, 1.04), (.05, .88)]; FOUR_A = [(.52, -.02), (.30, .34), (.04, .66), (.5, .64), (1.02, .62)]; FOUR_B = [(.74, .30), (.72, .7), (.68, 1.10)]
def frac(cx, den, seed): 
    glyph(ONE, cx-.62, 18.45, 1.85, w=.135, d=1., seed=seed, passes=3)
    if den == 3: glyph(THREE, cx-.60, 21.0, 1.9, w=.135, d=1., seed=seed+1, passes=3)
    else: glyph(FOUR_A, cx-.62, 20.95, 1.85, w=.135, d=1., seed=seed+1, passes=3); glyph(FOUR_B, cx-.62, 20.95, 1.85, w=.135, d=1., seed=seed+2, passes=3)
frac(FX[0], 3, 21); frac(FX[1]+.1, 4, 31)
# one slice of each shaded, out of the lines here and there
def shade(cx, n, a0, seed):
    g = np.random.default_rng(seed); s = 0; R = 2.42; a1 = a0+2*np.pi/n; dr = np.array([np.cos(.9), -np.sin(.9)]); nr = np.array([dr[1], -dr[0]])
    for o in np.arange(-R, R, .125):
        pts = np.array([[cx, CY]+nr*o+dr*t for t in np.arange(-R, R, .05)]); d = pts-[cx, CY]; r_ = np.hypot(*d.T); an = (np.arctan2(d[:, 1], d[:, 0])-a0) % (2*np.pi); ok = np.where((r_ < R) & (an < 2*np.pi/n) & (r_ > .05))[0]
        if len(ok) > 5: e = pts[ok[[0, -1]]]+g.normal(0, .07, (2, 2)); pencil([e[0], e.mean(0)+g.normal(0, .03, 2), e[1]], w=.10, d=.62, seed=seed+int(o*40)+200, passes=1)
shade(CX[0], 3, -np.pi/2, 3); shade(CX[1], 4, -np.pi/2, 5)
for k_, o in enumerate(np.arange(-1.2, 4.3, .135)): e0, e1 = np.array([7.5+max(0, o-2.6)*.9, 6.85+min(o, 2.6)]), np.array([7.5+min(3., (o+.05)*1.05+.3), max(6.8, 6.85+o-2.7+.0)]); e0[1] = np.clip(e0[1], 6.8, 9.5); pencil([e0, (e0+e1)/2+[.03, .02], e1], w=.10, d=.55, seed=400+k_, passes=1) if o > .1 else None
glyph(ONE, 4.55, 10.05, .62, w=.085, seed=57); pencil([(4.4, 10.78), (5.4, 10.74)], w=.08, seed=58); glyph([(.1, .2), (.5, 0), (.9, .25), (.5, .65), (.05, 1.), (1, .98)], 4.6, 10.9, .55, w=.085, seed=59)
glyph([(0, .1), (.5, .0), (1, .06)], 3.9, .95, .9, w=.09, seed=61); glyph([(.5, 0), (.45, 1)], 3.9, .95, .95, w=.09, seed=62)                            # T
glyph([(0, 0), (0, 1)], 4.75, .95, .95, w=.09, seed=63); glyph([(0, .6), (.4, .45), (.6, .6), (.6, 1)], 4.75, .95, .95, w=.09, seed=64)          # h
glyph([(0, .75), (.6, .72), (.5, .48), (.1, .52), (.0, .85), (.5, 1), (.8, .9)], 5.4, .95, .95, w=.09, seed=65); t_ = np.linspace(0, 6.6, 14); glyph(np.stack([.4+.36*np.cos(t_), .74+.27*np.sin(t_)], -1), 6.15, .95, .95, w=.09, seed=66)
t_ = np.linspace(-2.2, 2*np.pi-1.75, 26); wb = 1+.055*np.sin(t_*2.3+1)+.03*np.sin(t_*5)
loop = lambda cx, k: np.stack([cx+.05+1.80*k*wb*np.cos(t_)+.04*t_, 20.65+2.75*k*wb*np.sin(t_)-.05*t_], -1)
if not DONE: pencil(soft(loop(FX[1]+.1, 1.), 2), w=.13, d=1., seed=71, passes=2, wob=.05)
else:                                                          # hours later: the wrong loop rubbed out, the right one pressed hard
    keep = G.copy(); G[:] = 0; pencil(soft(loop(FX[1]+.1, 1.), 2), w=.16, d=.8, seed=71, passes=2, wob=.05); gh = cv2.GaussianBlur(G, (0, 0), 7)*.30+G*.10; G[:] = keep*1.0+gh
    for k in range(3): pencil(soft(loop(FX[0], 1.0+.03*k), 2), w=.16, d=1., seed=81+k, passes=2, wob=.07)
g_ = np.clip(G, 0, 1.15)[..., None]; a = a*(1-g_*.80)+np.array([.235, .238, .250])*g_*.80
# thumb smudges, a fold across the middle, one soft dog-ear
sm = cv2.GaussianBlur(G, (0, 0), 26); a *= (1-.16*np.clip(sm*2, 0, 1)*fbm(W, H, 160, 5, 3))[..., None]
yy = np.arange(H)/P; a *= (1-.10*np.exp(-((yy-13.95)/.035)**2))[:, None, None]
im = Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8))
'''
BACK_CODE = PRE + '''
P = 50; q = lambda c: int(round(c*P)); g = np.random.default_rng(5)                       # the other side of the sheet, seen through it
for y in (3., 4.6, 5.5, 12.6, 13.5, 20.6, 21.5): D.text((q(1.9), q(y)), ('4.   Write one fraction that is smaller than the one shown and draw it.', 'Show how you know.   Use a picture, words or numbers.')[int(y*10) % 2], font=font('sans', 21), fill=(0, 0, 0), anchor='lm')
for x in (4.2, 10.8, 17.4): D.rectangle((q(x-2.3), q(7), q(x+2.3), q(10.6)), outline=(0, 0, 0), width=4); D.rectangle((q(x-2.3), q(15), q(x+2.3), q(18.6)), outline=(0, 0, 0), width=4); D.line((q(x), q(7), q(x), q(10.6)), fill=(0, 0, 0), width=3); D.line((q(x-2.3), q(16.8), q(x+2.3), q(16.8)), fill=(0, 0, 0), width=3)
a = np.asarray(im)[:, ::-1]; a = cv2.GaussianBlur(a, (0, 0), 1.6); im = Image.fromarray(a)
'''
def _swap(code, *pairs):
    for a, b in pairs:
        assert code.count(a) == 1, a[:50]; code = code.replace(a, b)
    return code
# the third script: the sheet asks about bare numbers, and the pizzas are what he draws after Dot's answer
PLAIN_CODE = _swap(PAGE_CODE, ("T(1.9, 15.1, '2.   Write the fraction for one slice next to each pizza.', 12.5); T(2.72, 15.8, 'Which slice is bigger? Circle it.', 12.5);", "T(1.9, 15.35, '2.   Which is bigger? Circle it.', 17);"),
    ("; pizza(CX[0], CY, 2.75, 3, -np.pi/2, 4); pizza(CX[1], CY, 2.75, 4, -np.pi/2+.0, 9)", "; FX = (6.4, 15.0)"), ("for x in FX: D.line((q(x-1.15), q(20.6), q(x+1.15), q(20.6)), fill=(120, 120, 124), width=3)", "for x, n_ in zip(FX, '34'): D.line((q(x-1.35), q(20.6), q(x+1.35), q(20.6)), fill=ink, width=13); T(x, 18.95, '1', 92, a='mm'); T(x, 22.35, n_, 92, a='mm')"),
    ("frac(FX[0], 3, 21); frac(FX[1]+.1, 4, 31)", ""), ("shade(CX[0], 3, -np.pi/2, 3); shade(CX[1], 4, -np.pi/2, 5)", ""), ("loop(FX[1]+.1, 1.), 2), w=.13, d=1., seed=71, passes=2, wob=.05)", "loop(FX[1]-.1, 1.36), 2), w=.15, d=1., seed=71, passes=3, wob=.05)"))
i0, i1 = PAGE_CODE.index("T(1.9, 1.9, 'Name'"), PAGE_CODE.index("CX = (4.2, 13.72)"); j0, j1 = PAGE_CODE.index("for x in FX: D.line"), PAGE_CODE.index("a = np.asarray(im, np.float32)/255; H_"); k0, k1 = PAGE_CODE.index("frac(FX[0], 3, 21)"), PAGE_CODE.index("g_ = np.clip(G, 0, 1.15)")
DRAWN_CODE = PAGE_CODE[:i0]+"CX = (5.6, 15.9); CY = 19.6\n"+PAGE_CODE[j1:k0]+'''
def circle(cx, seed, R=3.55): t = np.linspace(-1.9, 2*np.pi-1.72, 40); w_ = 1+.022*np.sin(t*2+seed)+.014*np.sin(t*5+seed*2); pencil(soft(np.stack([cx+R*w_*np.cos(t), CY+R*.985*w_*np.sin(t)], -1), 2), w=.13, d=1., seed=seed, passes=3, wob=.035)
def cuts(cx, n, seed, R=3.5):
    for k in range(n): a_ = -np.pi/2+k*2*np.pi/n; pencil([(cx, CY), (cx+R*.5*np.cos(a_+.012), CY+R*.5*np.sin(a_+.012)), (cx+R*np.cos(a_), CY+R*np.sin(a_))], w=.12, d=1., seed=seed+k, passes=3, wob=.03)
def fill(cx, n, seed):
    g = np.random.default_rng(seed); R = 3.3; dr = np.array([np.cos(.9), -np.sin(.9)]); nr = np.array([dr[1], -dr[0]])
    for o in np.arange(-R, R, .15):
        pts = np.array([[cx, CY]+nr*o+dr*t for t in np.arange(-R, R, .05)]); d = pts-[cx, CY]; r_ = np.hypot(*d.T); an = (np.arctan2(d[:, 1], d[:, 0])+np.pi/2) % (2*np.pi); ok = np.where((r_ < R) & (an < 2*np.pi/n) & (r_ > .05))[0]
        if len(ok) > 5: e = pts[ok[[0, -1]]]+g.normal(0, .07, (2, 2)); pencil([e[0], e.mean(0)+g.normal(0, .03, 2), e[1]], w=.12, d=.8, seed=seed+int(o*40)+200, passes=1)
circle(CX[0], 3); circle(CX[1], 8); cuts(CX[0], 3, 40); cuts(CX[1], 4, 60); fill(CX[0], 3, 5); fill(CX[1], 4, 9)
'''+PAGE_CODE[k1:]
def page_img(done): return picture('page_done' if done else 'page', 2160, 2790, f'DONE = {done}\n'+PAGE_CODE)

STAIN = PRE + '''
S = W/SPAN; X, Y = np.meshgrid((np.arange(W)+.5)/S+X0, Y0+H/S-(np.arange(H)+.5)/S); R_ = np.zeros((H, W), np.float32); G_ = R_.copy(); B_ = R_.copy(); fine = fbm(W, H, .5*S, 2, 4, .6); wide = fbm(W, H, 6*S, 3, 4)
def ring(cx, cy, R, w, a, seed, arc=1., crisp=True):
    """where a wet foot stood"""
    g = np.random.default_rng(seed); th = np.arctan2(Y-cy, X-cx); r = np.hypot(X-cx, Y-cy); f = sum(g.uniform(.3, 1)*np.sin(k*th+g.uniform(0, 6.28)) for k in (1, 2, 3, 5)); f = f/2.6; rr = R*(1+.006*np.sin(th*2+seed)); wd = w*(1+.55*f); m = np.exp(-((r-rr)/np.maximum(wd, .02))**2)*sst(-.9+1.5*(1-arc), -.35+1.5*(1-arc), f+.5*(fine-.5)); m = m+.35*np.exp(-((r-rr*.90)/(w*.6))**2)*sst(.0, .5, f)
    m = m*(1+.35*np.sin(th*7+f*3)*np.sin(th*3+seed)); m = m+.16*(fine-.5) if crisp else m; return a*(sst(.28, .34, m)*(.22+.78*np.clip((m-.28)/.75, 0, 1)**.7) if crisp else m)
def blob(cx, cy, r, a=1., e=1., rot=0.): dx, dy = X-cx, Y-cy; u = dx*np.cos(rot)+dy*np.sin(rot); v = -dx*np.sin(rot)+dy*np.cos(rot); d = np.hypot(u/e, v*e)/r; d = d+.30*(fine-.5); return a*sst(1.02, .96, d)*(.22+.78*np.sqrt(np.clip(1-d*d, 0, 1)))
def add(L, m): np.maximum(L, m, out=L)
def pack(): return Image.fromarray((np.clip(np.stack([R_, G_, B_], -1), 0, 1)*255).astype(np.uint8))
'''
NEAR = (-22., -16., 44.)                                       # what the close stain picture covers: x0, y0, width in cm (height = 3/4 of it)
def stains(state):
    """R syrup, thick and wet; G the pale ring a wet glass leaves; B a dried wipe, greasy film"""
    x0, y0, sp = NEAR; head = f'X0, Y0, SPAN = {x0}, {y0}, {sp}\n'
    if state == 'night': body = '''
add(R_, ring(-8.3, -4.6, 3.75, .17, 1., 3)); add(R_, ring(-9.6, -2.9, 3.75, .10, .8, 8, .55)); add(R_, ring(7.9, 7.6, 3.75, .15, 1., 12, .8)); add(R_, ring(9.4, -6.6, 3.75, .13, .9, 21, .7)); add(G_, ring(-13.6, 7.4, 3.6, .13, .7, 5, .8, False)); add(G_, ring(5.6, 14.5, 3.9, .11, .6, 6, .9, False))
for x, y, r, e, t in ((-4.9, -8.6, .42, 1.3, .3), (-5.9, -8.0, .16, 1., 0), (-4.1, -9.1, .10, 1., 0), (6.3, -3.9, .20, 1.2, 1.), (7.2, -3.4, .09, 1., 0), (8.4, 1.6, .26, 1.5, 1.4), (-7.0, 1.2, .13, 1., 0)): add(R_, blob(x, y, r, 1., e, t))
s = fbm(W, H, 3*S, 9, 3); add(B_, .55*sst(.52, .72, s))
im = pack()'''
    elif state == 'dinner': body = '''
add(R_, ring(-8.8, 9.0, 3.75, .14, .9, 3, .8)); add(R_, ring(13.6, -1.8, 3.75, .15, 1., 8)); add(G_, ring(5.0, 10.4, 3.6, .12, .6, 5, .8, False))
for x, y, r, e, t in ((6.9, 5.2, .30, 1.4, .3), (7.6, 5.9, .12, 1., 0), (8.0, -5.4, .22, 1.2, 1.), (-6.9, -4.5, .16, 1.1, 0), (17.5, -7.2, .24, 1.3, 1.4), (1.7, 9.3, .15, 1., 0), (13.3, 13.6, .26, 1.2, .8)): add(R_, blob(x, y, r, 1., e, t))
s = fbm(W, H, 3*S, 9, 3); add(B_, .5*sst(.52, .72, s))
im = pack()'''
    elif state == 'late': body = '''
# half wiped: long arcs of a damp cloth, still drying, and what it missed
r = np.hypot(X+6, Y+62); th = np.arctan2(Y+62, X+6); st = fbm(W, H, .35*S, 21, 3); sm = cv2.resize(cv2.resize((fbm(W, H, 2.2*S, 22, 5, .75)*255).astype(np.uint8), (40, H)), (W, H)).astype(np.float32)/255; an = np.random.default_rng(4).random(900).astype(np.float32); an = np.convolve(an, [.25, .5, .25], 'same'); lines = np.interp((r % 90)*10, np.arange(900), an); lines2 = np.interp((r*.37 % 90)*10, np.arange(900), an)
band = sst(47, 50, r+2*(sm-.5))*sst(72, 66, r+3*(wide-.5)); add(B_, band*(.35+.65*lines)*(.55+.45*lines2)*sst(.25, .5, wide+.1)); add(G_, .30*band*sst(.62, .9, lines)*sst(.40, .60, wide))
add(R_, .9*ring(-8.8, 9.0, 3.75, .10, .9, 3, .25)); add(R_, blob(13.3, 13.6, .20, .8, 1.3, .8)); im = pack()'''
    else: body = '''
add(G_, ring(-13.6, 1.4, 3.6, .13, .55, 5, .7, False)); add(G_, ring(12.4, -7.5, 3.9, .11, .45, 6, .8, False)); s = fbm(W, H, 3*S, 9, 3); add(B_, .45*sst(.52, .72, s)); im = pack()'''
    return picture('stain_'+state, 2640, 1980, head+STAIN+body, 'Non-Color')

PAN_CODE = PRE + '''
# R icing thickness, G baked-on caramel, B scrape marks; the picture covers 34 x 24 cm
S = W/34.; X, Y = np.meshgrid((np.arange(W)+.5)/S-17., 12.-(np.arange(H)+.5)/S); fine = fbm(W, H, .35*S, 2, 4, .65); mid = fbm(W, H, 1.8*S, 3, 5, .6); wide = fbm(W, H, 7*S, 4, 3); g = np.random.default_rng(6)
ed = np.minimum(16.2-np.abs(X), 11.2-np.abs(Y)); X = X+1.5*(fbm(W, H, 3*S, 31, 4)-.5)+.25*(fine-.5); Y = Y+1.5*(fbm(W, H, 3*S, 32, 4)-.5)+.25*(fbm(W, H, .35*S, 33, 4, .65)-.5)
I = sst(.46, .60, mid*.6+wide*.4+.16*np.exp(-np.maximum(ed, 0)/1.1))*(.35+.65*mid); C_ = .25*np.exp(-np.maximum(ed, 0)/.7)*(.4+fine)*2.4+.30*sst(.50, .70, wide*.5+mid*.5)
# where each roll stood: a ragged brown ring, and little of the spiral
for i in range(4):
    for j in range(3):
        cx, cy = -12.2+i*8.1+g.normal(0, .3), -7.6+j*7.5+g.normal(0, .3); r = np.hypot(X-cx, (Y-cy)*g.uniform(.94, 1.06)); th = np.arctan2(Y-cy, X-cx); I *= 1-.85*sst(4.2, 3.3, r); q = fbm(W, H, 1.2*S, 50+i*3+j, 4, .65); C_ = np.maximum(C_, (.95*np.exp(-((r-3.75)/.36)**2)*sst(.34, .62, q)+.40*sst(.70, .92, .5+.5*np.cos(2*np.pi*(r/1.45-th/6.283+i*.3)))*sst(3.5, 2.8, r)*sst(.46, .60, q))*g.uniform(.6, 1.)); I = np.maximum(I, .55*sst(.60, .68, q)*sst(3.6, 3., r))
# a spatula, a fork and a finger went through it
ln = np.convolve(g.random(900), [.2, .6, .2], 'same').astype(np.float32); K_ = np.zeros((H, W), np.float32)
for x0, y0, a, L, w in ((-3, 3, .5, 15, 1.7), (5, -4, -.35, 17, 2.0), (-9, -5, .15, 11, 1.6), (9, 5, 1.2, 9, 1.6), (1, 8, -.1, 12, 1.2), (12, -7, .9, 8, .6), (-12, 6, -.8, 9, .7), (-4, -8, .3, 9, .5), (3, 1, 1.9, 8, .45)):
    u = (X-x0)*np.cos(a)+(Y-y0)*np.sin(a); v = -(X-x0)*np.sin(a)+(Y-y0)*np.cos(a)+.05*u*u/3; wv = w*(.72+.28*np.cos(u/L*2.6))*(1+.5*(mid-.5)); nb = fbm(W, H, .9*S, 80+int(x0*3+y0), 3); m = sst(1., .90, np.abs(v)/wv)*sst(L/2+.8, L/2-1.4, np.abs(u)+2.6*(nb-.5)); s = np.interp((v+3)*70, np.arange(900), ln); lip = np.exp(-((np.abs(v)-wv-.05)/.10)**2)*sst(L/2+.2, L/2-1.5, np.abs(u))*sst(.38, .62, nb); had = cv2.GaussianBlur(np.clip(I*1.6, 0, 1), (0, 0), .7*S); I = I*(1-m*(.72+.28*sst(.30, .55, s)))+m*had*.30*sst(.60, .85, s); I = np.maximum(I, lip*had*(.5+.7*mid)); C_ *= 1-.5*m*sst(.30, .5, s); K_ = np.maximum(K_, m*s*.9)
I = np.clip(I+.14*(fine-.5)*(I > .08), 0, 1); im = Image.fromarray((np.clip(np.stack([I, C_, K_], -1), 0, 1)*255).astype(np.uint8))
'''
PLATE_CODE = PRE + '''
# R sauce, G icing / butter, B knife scratches; 27 x 27 cm, centred
S = W/27.; X, Y = np.meshgrid((np.arange(W)+.5)/S-13.5, 13.5-(np.arange(H)+.5)/S); g = np.random.default_rng(SEED); fine = fbm(W, H, .3*S, SEED+2, 4, .65); mid = fbm(W, H, 1.6*S, SEED+3, 5, .6); wide = fbm(W, H, 5*S, SEED+4, 3); rr = np.hypot(X, Y); X = X+1.2*(fbm(W, H, 2.5*S, SEED+7, 4)-.5); Y = Y+1.2*(fbm(W, H, 2.5*S, SEED+8, 4)-.5)
pool = sst(.50, .60, wide*.55+mid*.45)*sst(8.8, 6.0, rr+2*(mid-.5)); R_ = .55*pool*(.4+.6*mid)+.45*pool*(sst(.50, .56, wide*.55+mid*.45)-sst(.56, .62, wide*.55+mid*.45))*2; ln = np.convolve(g.random(900), [.25, .5, .25], 'same').astype(np.float32); I_ = np.zeros((H, W), np.float32)
for k in range(7):                                             # wiped with a piece of bread, scraped with a fork
    cx, cy = g.normal(0, 5, 2); a0 = g.uniform(0, 6.283); r0 = g.uniform(6, 14); w = g.uniform(.5, 1.6); r = np.hypot(X-cx-r0*np.cos(a0), Y-cy-r0*np.sin(a0)); t = ((np.arctan2(Y-cy-r0*np.sin(a0), X-cx-r0*np.cos(a0))-a0-np.pi+np.pi) % (2*np.pi)-np.pi)*r0; nb = fbm(W, H, .8*S, SEED+20+k, 3); L = g.uniform(2.5, 6.5); m = sst(1., .8, np.abs(r-r0)/w/(.8+.5*mid))*sst(L, L*.55, np.abs(t)+3*(nb-.5)); s = np.interp((r % 12)*70, np.arange(900), ln); had = cv2.GaussianBlur(R_, (0, 0), 1.2*S); R_ = R_*(1-.85*m)+m*np.clip(had*1.5+.10, 0, 1)*sst(.50, .85, s)*.75
for k in range(34): x, y = g.normal(0, 4.8, 2); q = .04+.24*g.random()**3; d = np.hypot(X-x, (Y-y)*g.uniform(.8, 1.2)); R_ = np.maximum(R_, sst(q*1.15, q*.75, d))
for k in range(3): x, y = g.normal(0, 5., 2); q = g.uniform(.3, .9); d = np.hypot(X-x, (Y-y)*g.uniform(.6, 1.6))+1.4*(mid-.5); I_ = np.maximum(I_, sst(q, q*.5, d)*(.3+.7*fine))
K_ = np.zeros((H, W), np.uint8)
for k in range(170): x, y = g.normal(0, 3.6, 2); a = g.normal(.4, .6); L = g.uniform(.4, 3.); p = lambda u: (int((x+u*np.cos(a)+13.5)*S*16), int((13.5-y-u*np.sin(a))*S*16)); cv2.line(K_, p(-L/2), p(L/2), int(g.uniform(40, 190)), 1, cv2.LINE_AA, 4)
R_ *= sst(11.4, 10.2, rr); I_ *= sst(11.4, 10., rr); im = Image.fromarray((np.clip(np.stack([R_, I_, K_/255.], -1), 0, 1)*255).astype(np.uint8))
'''

# ================================================================== materials
def rewrap(mat):
    """a finished material, opened again so that something can be laid over it"""
    m = Mat('tmp'); dead = m.m; m.m, m.t = mat, mat.node_tree; m.b = next(n for n in m.t.nodes if n.type == 'BSDF_PRINCIPLED'); m.o = next(n for n in m.t.nodes if n.type == 'OUTPUT_MATERIAL'); bpy.data.materials.remove(dead); return m
def lf(m, f, a, b): return m.math('ADD', m.math('MULTIPLY', a, m.math('SUBTRACT', 1., f)), m.math('MULTIPLY', b, f))
def src(m, k):
    i = m.b.inputs[m.A.get(k, k)]; return i.links[0].from_socket if i.is_linked else (tuple(i.default_value)[:3] if hasattr(i.default_value, '__len__') else i.default_value)
def planar(m, img, x0, y0, w, h, centre=(0, 0), ext='CLIP'):
    """a picture laid flat over an object, in centimetres; returns its three channels"""
    s = sep(m, m.coord('Object')); uv = comb(m, m.math('DIVIDE', m.math('SUBTRACT', m.math('ADD', s[0], centre[0]), x0), w), m.math('DIVIDE', m.math('SUBTRACT', m.math('ADD', s[1], centre[1]), y0), h), 0.); t = m.n('ShaderNodeTexImage', {'Vector': uv}, image=img, extension=ext); return m.n('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs

TOP = (43., 8.); LIGHT, DARK = (.420,.285,.168), (.120,.068,.037)
def M_table(state):
    m = rewrap(M_timber('table', LIGHT, DARK, 14., 0, .46, .40, 0., 1.3, 3., .9)); o = m.coord('Object'); x0, y0, sp = NEAR; R, G, B = planar(m, stains(state), x0, y0, sp, sp*.75, TOP); up = m.math('GREATER_THAN', sep(m, m.coord('Normal'))[2], .7); R = m.math('MULTIPLY', R, up); G = m.math('MULTIPLY', G, up); B = m.math('MULTIPLY', B, up)
    # small dents and the paler, thirstier wood where the finish has gone
    v = m.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': .22}); dent = m.math('MULTIPLY', m.ramp(v.outputs['Distance'], [(.012, 1), (.050, 0)]), m.math('GREATER_THAN', m.n('ShaderNodeSeparateColor', {0: v.outputs['Color']}).outputs[0], .62)); bare = m.ramp(m.noise(o, .075, 5, .68, .5), [(.56, 0), (.74, 1)])
    c = m.mix(m.math('MULTIPLY', bare, .34), src(m, 'base'), tuple(min(1, q*1.45+.02) for q in LIGHT)); c = m.mix(m.math('MULTIPLY', dent, .55), c, tuple(q*.5 for q in DARK)); c = m.mix(m.math('MULTIPLY', G, .30), c, (.62,.52,.42)); wet = m.ramp(R, [(.03, 0), (.16, 1)]); c = m.mix(m.math('MULTIPLY', wet, .92), c, m.mix(1., c, m.ramp(R, [(.05, (.30,.12,.045)), (.20, (.62,.34,.13)), (.60, (.66,.36,.14)), (1., (.44,.19,.06))]), 'MULTIPLY'))
    r = m.math('ADD', src(m, 'rough'), m.math('MULTIPLY', bare, .16)); r = m.math('SUBTRACT', r, m.math('MULTIPLY', B, .21 if state == 'late' else .13)); r = m.math('ADD', r, m.math('MULTIPLY', G, .15)); r = lf(m, wet, r, .06)
    n = src(m, 'Normal'); nn = m.math('ADD', R, m.math('MULTIPLY', dent, -.35)); m.to('Normal', m.bump(nn, 1., .085, n)).to('base', c).to('rough', r); m.set('spec', .34 if state == 'homework' else .5); return m.m

def M_page(img, back, through=.64, name='page'):
    """office paper: from the front plain and toothy, against the light cloudy, fibrous, and the other side shows"""
    m = Mat(name, rough=.88, spec=.22); uv = m.coord('UV'); u = sep(m, uv); p = comb(m, m.math('MULTIPLY', u[0], 21.6), m.math('MULTIPLY', u[1], 27.9), 0.); tone = tex(m, img); f1 = m.noise(m.mapping(p, (2.2, 13., 1), (0, 0, .6)), 1.6, 4, .72, dim='2D'); f2 = m.noise(m.mapping(p, (13., 2.2, 1), (0, 0, -.35)), 1.6, 4, .72, dim='2D'); fib = m.math('MULTIPLY', m.math('ADD', f1, f2), .5); tooth = m.noise(p, 26., 3, .7, dim='2D'); form = m.noise(p, 3.4, 5, .62, .25, dim='2D'); big = m.noise(p, .35, 3, .5, dim='2D')
    col = (.80,.785,.745); c = m.mix(m.math('MULTIPLY', big, .30), col, tuple(q*.93 for q in col)); c = m.mix(m.math('MULTIPLY', m.ramp(fib, [(.44, 0), (.62, 1)]), .10), c, (.62,.57,.50)); c = m.mix(1., c, tone, 'MULTIPLY')
    soft_ = m.math('ADD', m.math('MULTIPLY', m.noise(p, .30, 2, .5, dim='2D'), 1.), m.math('MULTIPLY', m.noise(m.mapping(p, (1, .25, 1), (0, 0, .5)), .55, 2, .5, dim='2D'), .5)); n0 = m.bump(soft_, .5, .16); m.to('base', c).to('Normal', m.bump(m.math('ADD', fib, m.math('MULTIPLY', tooth, .5)), .30, .0045, n0))
    hair = lambda sc, a, w: m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(m.mapping(p, (1., .38, 1), (0, 0, a)), sc, 2, .4, .8, dim='2D'), .5)), [(0, 1), (w, 0)]); hr = m.math('MULTIPLY', m.math('MAXIMUM', hair(2.1, .5, .010), hair(2.7, -.9, .009)), m.ramp(m.noise(p, 1.1, 2, dim='2D'), [(.46, 0), (.58, 1)])); k = m.math('ADD', m.math('MULTIPLY', m.math('SUBTRACT', form, .5), 1.10), m.math('MULTIPLY', m.math('SUBTRACT', fib, .5), 1.9)); k = m.math('SUBTRACT', k, m.math('MULTIPLY', hr, .34)); lt = m.mix(m.math('ADD', k, .5, None, True), (.70,.60,.46), (1., .935, .80)); lt = m.mix(1., m.mix(1., lt, tone, 'MULTIPLY'), tone, 'MULTIPLY'); gb = m.n('ShaderNodeRGBToBW', {0: tex(m, back)}).outputs[0]; lt = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', 1., gb), .17), lt, (.22,.16,.10))
    t = m.n('ShaderNodeBsdfTranslucent', {'Color': lt, 'Normal': n0}); x = m.n('ShaderNodeMixShader', {0: through, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m

def M_stoneware(name, col=(.64,.605,.535), rim=(.30,.165,.085), rimr=13.05, rimw=.35, food=None, sauce=(.27,.105,.030), seed=0., base_z=.0):
    """reactive glaze: pooled, speckled with iron, breaking to brown where it runs thin on the rim"""
    m = Mat(name, rough=.20, coat=.35, coat_rough=.07); o = m.coord('Object'); s = sep(m, o); r = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', s[0], s[0]), m.math('MULTIPLY', s[1], s[1]))); oo = m.mapping(o, loc=(seed*7, seed*3, 0)); a = m.noise(oo, .28, 5, .62, .3); b = m.noise(oo, 1.7, 4, .6)
    c = m.mix(m.ramp(a, [(.34, 0), (.68, 1)]), tuple(q*.86 for q in col), col); v = m.n('ShaderNodeTexVoronoi', {'Vector': m.mapping(oo, (1, 1, 1)), 'Scale': 2.6}); sz = m.n('ShaderNodeSeparateColor', {0: v.outputs['Color']}).outputs; sp = m.math('LESS_THAN', v.outputs['Distance'], m.math('MULTIPLY', m.math('POWER', sz[0], 5.), .17)); c = m.mix(m.math('MULTIPLY', sp, m.math('MULTIPLY_ADD', sz[1], .5, .4)), c, (.10,.055,.030))
    k = m.ramp(m.math('ADD', m.math('DIVIDE', m.math('SUBTRACT', r, rimr), rimw), m.math('MULTIPLY', m.math('SUBTRACT', b, .5), 1.6)), [(0, 0), (1., 1)]); c = m.mix(m.math('MULTIPLY', k, .85), c, m.mix(b, rim, tuple(q*1.9 for q in rim))); rg = smudge(m, o, .17, .16, .25); h = m.math('MULTIPLY', a, .8); nrm = m.bump(h, .35, .07)
    if food is not None:
        R, G, B = planar(m, food, -13.5, -13.5, 27., 27.); up = m.math('GREATER_THAN', sep(m, m.coord('Normal'))[2], .25); R, G, B = (m.math('MULTIPLY', q, up) for q in (R, G, B)); c = m.mix(m.math('MULTIPLY', B, .26), c, (.16,.155,.15)); thin = m.mix(1., c, tuple(min(1, q*2.6+.10) for q in sauce), 'MULTIPLY'); c = m.mix(m.ramp(R, [(.02, 0), (.30, 1)]), c, thin); c = m.mix(m.ramp(R, [(.25, 0), (.95, 1)]), c, sauce); c = m.mix(m.ramp(G, [(.08, 0), (.5, .9)]), c, (.80,.755,.66)); rg = lf(m, m.ramp(R, [(.05, 0), (.5, 1)]), rg, m.math('MULTIPLY_ADD', b, .5, .06)); rg = lf(m, m.ramp(G, [(.08, 0), (.4, 1)]), rg, .30); rg = m.math('ADD', rg, m.math('MULTIPLY', B, .15)); nrm = m.bump(m.math('ADD', R, m.math('MULTIPLY', G, 1.4)), .8, .07, nrm)
        m.t.links.new(m.math('SUBTRACT', .35, m.math('MULTIPLY', m.math('MAXIMUM', R, G), .35)), m.b.inputs['Coat Weight'])
    m.to('base', c).to('rough', rg).to('Normal', nrm); return m.m

def M_flat(name='flatware', base=(.60,.585,.56), rough=.17):
    """stainless that has been through the machine for ten years"""
    m = Mat(name, base=base, metal=1, rough=rough); o = m.coord('Object'); f = m.noise(m.mapping(o, (14, .35, 14)), 2.2, 3, .7); sw = m.noise(o, 2.4, 6, .8, 2.5); r = m.math('ADD', smudge(m, o, rough, .20, .30), m.math('MULTIPLY', m.math('SUBTRACT', sw, .5), .12)); m.to('rough', r).to('Normal', m.bump(m.math('ADD', m.math('MULTIPLY', f, .5), m.math('MULTIPLY', sw, .3)), .10, .008)).to('base', m.mix(m.math('MULTIPLY', m.noise(o, .8, 4), .5), base, tuple(q*.82 for q in base))); return m.m

def M_napkin(name, col, w, h, stripe=None, pitch=.10, hem=1.1, trans=.12):
    """woven linen with a turned, stitched hem. UV is in centimetres from one corner"""
    m = rewrap(M_cloth(name, col, pitch, stripe, 0.)); uv = sep(m, m.coord('UV')); d = m.math('MINIMUM', m.math('MINIMUM', uv[0], m.math('SUBTRACT', w, uv[0])), m.math('MINIMUM', uv[1], m.math('SUBTRACT', h, uv[1]))); dbl = m.ramp(m.math('DIVIDE', d, hem*2), [(.48, 1), (.52, 0)]); line = m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', d, hem-.14)), [(.02, 1), (.06, 0)]); along = m.math('ADD', uv[0], uv[1]); st = m.math('GREATER_THAN', m.math('SINE', m.math('MULTIPLY', along, 21.)), -.35); st = m.math('MULTIPLY', line, st)
    c = m.mix(m.math('MULTIPLY', st, .55), src(m, 'base'), tuple(min(1, q*1.25+.03) for q in col)); wr = m.noise(comb(m, uv[0], uv[1], 0.), .55, 5, .62, .6); m.to('base', m.mix(m.math('MULTIPLY', dbl, .10), c, tuple(q*.7 for q in col))).to('Normal', m.bump(m.math('ADD', m.math('MULTIPLY', dbl, 1.), m.math('ADD', m.math('MULTIPLY', line, -.7), m.math('MULTIPLY', wr, 1.1))), .55, .05, src(m, 'Normal')))
    if trans: t = m.n('ShaderNodeBsdfTranslucent', {'Color': src(m, 'base')}); x = m.n('ShaderNodeMixShader', {0: trans, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0])
    return m.m
def M_crumb(name='crumb', pale=(.66,.47,.27), brown=(.23,.095,.034), k=(0., 1.)):
    m = Mat(name, rough=.92, spec=.2, sss=.12, sss_scale=.06); at = m.n('ShaderNodeAttribute', attribute_name='tone', attribute_type='INSTANCER').outputs['Fac']; o = m.coord('Object'); n = m.noise(o, 3.2, 4, .7); p = m.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 5.}).outputs['Distance']; f = m.math('ADD', m.math('MULTIPLY', m.math('POWER', at, 1.6), k[1]), m.math('ADD', k[0], m.math('MULTIPLY', m.math('SUBTRACT', n, .5), .9)), None, True); m.to('base', m.mix(f, pale, brown)).to('Normal', m.bump(m.math('ADD', n, m.math('MULTIPLY', p, .8)), .9, .10)); return m.m
def bits(mat, n=5, seed=0, res=(18, 12), rough=.8):
    """torn crumbs, unit size, hidden, to be scattered"""
    H = coll('bits', hidden=True); r = np.random.default_rng(seed); out = []
    for i in range(n): A, T = sphere_pts(*res); Q = np.stack([np.cos(A)*np.sin(T), np.sin(A)*np.sin(T), np.cos(T)], -1).reshape(-1, 3); R = 1+rough*(.75*rnoise(Q, 1.5, seed+i, 2)+.5*rnoise(Q, 4., seed+i+50, 2)); out.append(mesh(f'bit{i}', Q*R[:, None]*.5*r.uniform(.75, 1.15, 3), grid_faces(res[0], res[1], True)[:, ::-1], mat, True, H))
    return out

# ================================================================== things
def strip(name, S, hw, zc, thick, mat, cols=None, open_=None, cup=None, sub=2):
    """a flat thing bent along its length (local x): S stations, hw half widths, zc centre height, thick; cols: positions across -1..1; open_(i, j): no metal in this cell"""
    cols = np.asarray(cols if cols is not None else np.linspace(-1, 1, 7)); ns, nc = len(S), len(cols); V = np.array([(S[i], cols[j]*hw[i], zc[i]+(cup(i, cols[j]) if cup else 0.)) for i in range(ns) for j in range(nc)]); F = [(i*nc+j, (i+1)*nc+j, (i+1)*nc+j+1, i*nc+j+1) for i in range(ns-1) for j in range(nc-1) if not (open_ and open_(i, j))]
    o = mesh(name, V, np.array(F), mat, True); vg = o.vertex_groups.new(name='th'); t = np.asarray(thick, float)/max(thick); [vg.add([i*nc+j for j in range(nc)], float(t[i]), 'REPLACE') for i in range(ns)]; s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = max(thick); s.offset = 0; s.vertex_group = 'th'; s.use_even_offset = False; b = o.modifiers.new('u', 'SUBSURF'); b.levels = b.render_levels = sub; return o
def fork(mat, tines=4):
    """19.6 cm, lying on its back; x runs from the tine tips (0) to the end of the handle, z = 0 is the lowest point"""
    S = np.r_[0, .12, .5, 1.2, 2.2, 3.4, 4.3, 4.75, 5.3, 6.0, 6.8, 7.8, 9.2, 11., 13., 15., 17., 18.4, 19.2, 19.6]; hw = np.interp(S, [0, .5, 3, 4.6, 5.4, 6.2, 7., 8., 10, 14, 17.6, 18.9, 19.6], [1.02, 1.08, 1.20, 1.24, 1.12, .78, .46, .34, .36, .56, .86, .82, .42]); zc = np.interp(S, *catmull([(0, 1.18), (1.2, .52), (3.0, .10), (4.6, .30), (6.4, 1.22), (8.2, 1.70), (11, 1.52), (15, .82), (18, .22), (19.6, .10)], 12).T); th = np.interp(S, [0, 1, 4, 6, 8, 11, 17, 19.6], [.10, .13, .17, .24, .36, .26, .20, .16]); c = [-1+.25+.5*i for i in range(tines)]; w = .165; cols = np.array([q for ci in c for q in (ci-w, ci, ci+w)])/(.75+w)
    o = strip('fork', S, hw, zc, th, mat, cols, lambda i, j: j % 3 == 2 and S[i+1] <= 4.31, lambda i, v: -.10*(1-v*v)*ss(6.5, 3.5, S[i])+.03*(1-v*v)*ss(7, 10, S[i])); me = o.data
    for i in range(3):                                          # the tines narrow to blunt points
        for t in range(tines): k = [.38, .72, .92][i]; a = [i*len(cols)+3*t+q for q in range(3)]; m = me.vertices[a[1]].co.y; [setattr(me.vertices[q].co, 'y', m+(me.vertices[q].co.y-m)*k) for q in a]
    return o
def spoon(mat):
    S = np.r_[0, .15, .6, 1.4, 2.6, 3.8, 4.8, 5.5, 6.1, 7., 8.4, 10.5, 12.5, 14, 14.8, 15.2]; hw = np.interp(S, [0, .15, .6, 1.4, 2.6, 3.8, 4.8, 5.5, 6.1, 7, 10, 13.6, 14.8, 15.2], [.30, .75, 1.22, 1.52, 1.60, 1.40, .95, .50, .34, .27, .34, .62, .55, .25]); zc = np.interp(S, *catmull([(0, .85), (2.4, .62), (4.8, .85), (6.4, 1.35), (8.4, 1.5), (12, .75), (15.2, .15)], 12).T); return strip('spoon', S, hw, zc, np.interp(S, [0, 5, 7, 15], [.09, .14, .26, .16]), mat, np.linspace(-1, 1, 7), None, lambda i, v: -.70*(1-v*v)*(1-((S[i]-2.5)/2.7)**2 if abs(S[i]-2.5) < 2.7 else 0.))
def knife_(mat):
    S = np.r_[0, .2, .8, 2., 5., 8.5, 10.4, 11., 11.6, 13., 16., 19., 21., 21.8, 22.]; hw = np.interp(S, [0, .2, .8, 2., 8.5, 10.4, 11., 11.6, 14, 19, 21.8, 22], [.25, .55, .86, .98, .95, .82, .55, .48, .60, .72, .55, .3]); return strip('knife', S, hw, np.full(len(S), .30)+np.interp(S, [0, 11, 22], [-.10, .0, .02]), np.interp(S, [0, 9, 11, 12, 22], [.06, .10, .30, .52, .50]), mat, np.linspace(-1, 1, 5))
def rest(o, xy, a, tree, com=None, half=.5):
    """lets a long thin thing (local x) down onto whatever lies there: it ends up touching at two places, one on each side of its balance point"""
    o.location = (*xy, 0); o.rotation_euler = (0, 0, a); bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', v); e.to_mesh_clear(); v = v.reshape(-1, 3); L = v[:, 0].max(); com = com or L*.5; X = np.arange(.3, L, .35); P = []
    for x in X:
        q = v[np.abs(v[:, 0]-x) < .3]
        if len(q) == 0: continue
        w = np.abs(q[:, 1]).max()*half*1.6; hh = max(land(tree, xy[0]+math.cos(a)*x-math.sin(a)*y, xy[1]+math.sin(a)*x+math.cos(a)*y, 30.)[0][2] for y in (-w, 0, w)); P.append((x, hh-q[:, 2].min()))
    P = np.array(P); A, B = P[P[:, 0] <= com], P[P[:, 0] > com]; best = max(((h0+(h1-h0)*(com-x0)/(x1-x0), h0, (h1-h0)/(x1-x0), x0) for x0, h0 in A for x1, h1 in B), key=lambda q: q[0]); k = best[2]; o.rotation_euler = (0, -math.atan(k), a); o.location = (*xy, best[1]-k*best[3]-.01); return o
def place(o, xy, a=0., z=0., tilt=(0., 0.)): o.location = (*xy, z); o.rotation_euler = (tilt[0], tilt[1], a); return o
def plate(xy, mat, z=0., rot=0., r=13.3): o = lathe('plate', fillet([(0, .42), (r*.50, .42), (r*.52, 0), (r*.60, 0), (r*.62, .38), (r*.90, 1.15), (r, 2.25), (r*.985, 2.42), (r*.955, 2.30), (r*.86, 1.45), (r*.60, .82), (0, .78)], [0, .05, .08, .10, .3, 1.5, .10, .10, .12, 1.5, 1.6, 0], 7), mat, 200); return place(o, xy, rot, z)
def cup(xy, mat, rot=0., r=4.15, h=9.1, dregs=(.050,.021,.008), z=0.):
    """a mug somebody has finished: a dried tide line, a last mouthful gone cold"""
    g = empty('cup', None, (*xy, z)); g.rotation_euler = (0, 0, rot); o = lathe('cupb', fillet([(0, .35), (r*.70, .35), (r*.73, 0), (r*.84, 0), (r*.98, .9), (r*.985, h*.55), (r, h), (r-.12, h+.16), (r-.36, h), (r-.40, 1.5), (r*.62, .72), (0, .70)], [0, .05, .08, .25, .9, 6, .10, .12, .10, 1.0, 1.2, 0], 8), mat, 160); o.parent = g
    P = catmull([(r*.975, 0, h*.83), (r*1.18, 0, h*.88), (r*1.62, 0, h*.76), (r*1.70, 0, h*.50), (r*1.42, 0, h*.27), (r*.975, 0, h*.20)], 14); n = len(P); q = np.linspace(0, 1, n); v, f, uv = tube(P, .44+.16*np.exp(-(q/.10)**2)+.16*np.exp(-((1-q)/.10)**2), 18, up=(0, 1, 0)); v[:, 1] *= 1.55; e = mesh('ear', v, f, mat, True); e.parent = g
    cm = Mat('dregs', base=dregs, rough=.05); d = lathe('dregs', [(0, 1.55), (r-.62, 1.55), (r-.46, 1.585), (r-.395, 1.66)], cm.m, 96); d.data.flip_normals(); d.parent = g; return g
def M_mug(name, col, rim, seed, h=9.1, r=4.15):
    m = rewrap(M_stoneware(name, col, rim, 99., 1., None, seed=seed)); s = sep(m, m.coord('Object')); rr = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', s[0], s[0]), m.math('MULTIPLY', s[1], s[1]))); ins = m.math('MULTIPLY', m.math('LESS_THAN', rr, r-.22), m.math('GREATER_THAN', s[2], .6)); n = m.noise(m.coord('Object'), 1.1, 4, .65); zt = m.math('ADD', s[2], m.math('MULTIPLY', m.math('SUBTRACT', n, .5), .5))
    line = m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', zt, 2.6)), [(.04, 1), (.20, 0)]); film = m.ramp(m.math('DIVIDE', zt, 10.), [(.25, .75), (.62, .12), (.70, 0)]); st = m.math('MULTIPLY', ins, m.math('MAXIMUM', m.math('MULTIPLY', line, .75), m.math('MULTIPLY', film, m.math('ADD', .15, m.math('MULTIPLY', n, .55))))); c = m.mix(st, src(m, 'base'), (.13,.060,.024))
    k = m.ramp(m.math('ADD', m.math('SUBTRACT', s[2], h-.35), m.math('MULTIPLY', m.math('SUBTRACT', n, .5), 1.1)), [(0, 0), (.35, 1)]); c = m.mix(m.math('MULTIPLY', k, .8), c, rim); foot = m.ramp(m.math('ADD', s[2], m.math('MULTIPLY', m.math('SUBTRACT', n, .5), .7)), [(.95, 1), (1.05, 0)]); c = m.mix(m.math('MULTIPLY', foot, m.math('GREATER_THAN', rr, r*.72)), c, (.42,.30,.20)); m.to('base', c); return m.m
def loft(name, w, d, rc, prof, mat, nc=10):
    """rounded-rectangle vessel: prof = [(outset, z)] walked from the outer foot, over the rim, down to the floor inside"""
    V = []; n = 4*nc
    for q, z in prof:
        hx, hy, r = w/2+q, d/2+q, max(.05, rc+q)
        for cx, cy, a0 in ((hx-r, hy-r, 0), (-hx+r, hy-r, 1), (-hx+r, -hy+r, 2), (hx-r, -hy+r, 3)): V += [(cx+r*math.cos((a0+i/(nc-1))*math.pi/2), cy+r*math.sin((a0+i/(nc-1))*math.pi/2), z) for i in range(nc)]
    m = len(prof); F = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(m-1) for i in range(n)]+[tuple((m-1)*n+i for i in range(n)), tuple(reversed(range(n)))]; o = mesh(name, V, F, mat, True); o.data.set_sharp_from_angle(angle=math.radians(50)); return o
def bakingpan(xy, rot):
    """33 x 23 cm of old aluminium, brown in the corners, scraped down to icing"""
    m = Mat('pan', base=(.50,.49,.47), metal=1, rough=.34); o = m.coord('Object'); R, G, B = planar(m, picture('panfood', 2040, 1440, PAN_CODE, 'Non-Color'), -17., -12., 34., 24.); s = sep(m, o); nn = sep(m, m.coord('Normal')); ins = m.math('MULTIPLY', m.math('MAXIMUM', m.math('GREATER_THAN', nn[2], .3), m.math('LESS_THAN', m.math('ADD', m.math('MULTIPLY', nn[0], s[0]), m.math('MULTIPLY', nn[1], s[1])), 0.)), m.math('LESS_THAN', s[2], 4.1)); box = m.math('MULTIPLY', m.math('LESS_THAN', m.math('ABSOLUTE', s[0]), 16.62), m.math('LESS_THAN', m.math('ABSOLUTE', s[1]), 11.62)); ins = m.math('MULTIPLY', ins, box); R, G, B = (m.math('MULTIPLY', q, ins) for q in (R, G, B)); n = m.noise(o, 1.4, 5, .65); n2 = m.noise(o, .25, 4, .6); f = m.noise(m.mapping(o, (.4, 16, 16)), 1.4, 3, .7)
    old = m.math('MULTIPLY', m.ramp(m.math('ADD', n2, m.math('MULTIPLY', n, .4)), [(.62, 0), (.95, 1)]), .55); base = m.mix(old, m.mix(m.math('MULTIPLY', n, .5), (.52,.505,.48), (.36,.345,.32)), (.17,.105,.055)); base = m.mix(m.math('MULTIPLY', B, .30), base, (.66,.65,.63)); car = m.ramp(G, [(.10, 0), (.62, 1)]); ice = m.ramp(R, [(.07, 0), (.30, 1)])
    c = m.mix(m.math('MULTIPLY', car, .93), base, m.mix(n, (.23,.085,.022), (.060,.020,.007))); c = m.mix(ice, c, m.mix(m.ramp(R, [(.18, 0), (.6, 1)]), (.60,.49,.34), (.84,.80,.72))); food = m.math('MAXIMUM', m.math('MULTIPLY', car, .95), ice); m.to('metal', m.math('SUBTRACT', 1., food)); r = m.math('ADD', smudge(m, o, .34, .18, .2), m.math('MULTIPLY', m.math('SUBTRACT', f, .5), .16)); r = lf(m, car, r, .30); r = lf(m, ice, r, m.math('MULTIPLY_ADD', n, .30, .10)); m.to('base', c).to('rough', r); h = m.math('ADD', m.math('MULTIPLY', m.ramp(R, [(.16, 0), (.95, 1)]), 1.5), m.math('ADD', m.math('MULTIPLY', G, .32), m.math('MULTIPLY', f, .05))); m.to('Normal', m.bump(h, .8, .09)); m.t.links.new(m.math('MULTIPLY', ice, .22), m.b.inputs['Subsurface Weight']); m.set('sss_scale', .15)
    pr = fillet([(-1.0, 0), (-.55, 0), (.30, 4.55), (.95, 4.60), (1.05, 4.82), (.80, 4.98), (.10, 4.90), (-.02, 4.66), (-.80, .42), (-1.6, .10), (-2.4, .09)], [0, .5, .15, .14, .12, .14, .15, .3, .9, .8, 0], 6); o = loft('pan', 33., 23., 2.6, pr, m.m); o.location = (*xy, .02); o.rotation_euler = (0, 0, rot); return o
def pencil(xy, a, L=16.2, col=(.82,.43,.045), bitten=True, seed=0, z=0., eraser=(.70,.30,.26)):
    """hexagonal, sharpened with a knife-edged scallop, chewed at the end. Local x from the point (0) to the eraser; rolls about its own axis"""
    R = .37; nu, na = 420, 60; u = np.linspace(0, L, nu); A = np.arange(na)/na*TAU; rng = np.random.default_rng(seed); hexr = R*math.cos(math.pi/6)/np.cos((A+math.pi/6) % (math.pi/3)-math.pi/6); hexr = np.minimum(hexr, R*.965); fe = L-2.0; er = L-1.02
    cone = .042+u*.175; U, AA = np.meshgrid(u, A, indexing='ij'); H_ = np.broadcast_to(hexr, U.shape); CN = np.broadcast_to(cone[:, None], U.shape); r = np.minimum(H_, CN*(1+.02*np.sin(AA*7+U*3))); r = np.where(U < .10, np.minimum(r, .02+U*.5), r); fer = U > fe; rf = .355+.022*(np.abs(((U-fe)/.98*5.2) % 1-.5) < .28)*((U-fe) < .92); r = np.where(fer, rf, r); r = np.where(U > er, .335*np.sqrt(np.clip(1-((U-er-.62)/.40).clip(0)**2, 0, 1))+.012*np.sin(AA*3+2), r); pits = np.zeros_like(U)
    if bitten:
        for k in range(26): c, b = rng.uniform(fe-2.9, fe-.25), rng.uniform(0, TAU); d = np.hypot((U-c)/rng.uniform(.07, .16), ((AA-b+math.pi) % TAU-math.pi)*R/rng.uniform(.12, .22)); pits = np.maximum(pits, np.exp(-d**2)*rng.uniform(.4, 1.))
        r = r-pits*.075*(~fer)
    V = np.stack([U, r*np.cos(AA), r*np.sin(AA)], -1).reshape(-1, 3); m = Mat('pencil', rough=.30, coat=.3, coat_rough=.12); at = lambda k: m.n('ShaderNodeAttribute', attribute_name=k).outputs['Fac']; o = m.coord('Object'); s = sep(m, o); gr = m.noise(m.mapping(o, (.5, 9, 9)), 2.2, 4, .7); chip = m.noise(o, 3.5, 5, .7); wood = m.mix(gr, (.66,.43,.24), (.46,.25,.12)); c = m.mix(m.math('MULTIPLY', chip, .25), col, tuple(q*.72 for q in col)); chips = m.math('MAXIMUM', m.math('MULTIPLY', at('pit'), 1.3), m.ramp(chip, [(.70, 0), (.73, 1)])); c = m.mix(m.ramp(chips, [(.42, 0), (.55, 1)]), c, wood)
    cut = m.ramp(at('cut'), [(.500, 0), (.506, 1)]); c = m.mix(cut, c, wood); lead = m.math('LESS_THAN', s[0], .62); c = m.mix(lead, c, (.030,.030,.034)); isf = m.math('GREATER_THAN', s[0], fe); ise = m.math('GREATER_THAN', s[0], er); c = m.mix(isf, c, (.62,.60,.52)); c = m.mix(ise, c, m.mix(m.math('MULTIPLY', m.ramp(m.math('ADD', s[0], m.math('MULTIPLY', chip, .5)), [(0, 0), (1, 1)]), .0), eraser, (.2,.2,.2))); smd = m.ramp(m.math('ADD', m.math('SUBTRACT', s[0], er+.35), m.math('MULTIPLY', chip, .5)), [(.2, 0), (.6, 1)]); c = m.mix(m.math('MULTIPLY', m.math('MULTIPLY', smd, ise), .7), c, (.10,.085,.085)); m.to('base', c)
    m.to('metal', m.math('SUBTRACT', isf, ise)); rg = lf(m, cut, m.math('MULTIPLY_ADD', chip, .2, .24), .75); rg = lf(m, lead, rg, .38); rg = lf(m, ise, rg, .85); m.to('rough', rg).to('Normal', m.bump(m.math('ADD', gr, m.math('MULTIPLY', chip, .6)), .25, .008)); m.t.links.new(m.math('MULTIPLY', m.math('SUBTRACT', 1., m.math('MAXIMUM', cut, isf)), .3), m.b.inputs['Coat Weight'])
    o = mesh('pencil', V, grid_faces(nu, na, False, True)[:, ::-1], m.m, True, None, None, dict(cut=('FLOAT', (.5+(H_-CN)*2.).clip(0, 1).ravel()*(U.ravel() < fe)), pit=('FLOAT', pits.ravel()))); o.rotation_mode = 'QUATERNION'; o['xy'], o['a'], o['L'] = xy, a, L; o.location = (*xy, z+.33); o.rotation_quaternion = Quaternion((0, 0, 1), a) @ Quaternion((1, 0, 0), math.radians(30)); return o
def eraser(xy, a, size=(4.6, 1.9, 1.05)):
    """a pink block worn round at one corner, grey where it has worked"""
    A, T = sphere_pts(150, 90); Q = np.stack([np.cos(T), np.sin(T)*np.cos(A), np.sin(T)*np.sin(A)], -1).reshape(-1, 3); h = np.array(size)/2; n = 11.; P = Q/((np.abs(Q/h)**n).sum(1)**(1/n))[:, None]; w = np.clip((P[:, 0]-.35)/1.9, 0, 1)
    P[:, 2] -= w**2*.62*(P[:, 2] > -.3)*(.55+.45*np.sin(P[:, 1]*1.3+.6)); P[:, 1] *= 1-.16*w**2; P[:, 0] -= .35*w**2*np.abs(P[:, 1])**1.5; P[:, 0] += .14*P[:, 2]*np.sign(-P[:, 0]); P *= 1+.012*rnoise(P, 1.6, 4)[:, None]; bm = mesh('eraser', P, grid_faces(150, 90, True)[:, ::-1], None); me = bm.data
    m = Mat('rubber', rough=.78, sss=.15, sss_scale=.15); o = m.coord('Object'); q = sep(m, o); n = m.noise(o, 1.6, 5, .65); g = m.ramp(m.math('ADD', m.math('MULTIPLY', q[0], .28), m.math('MULTIPLY', n, .62)), [(.48, 0), (.85, 1)]); m.to('base', m.mix(m.math('MULTIPLY', g, .7), m.mix(n, (.66,.27,.25), (.74,.36,.33)), (.17,.135,.14))).to('Normal', m.bump(m.math('ADD', n, m.math('MULTIPLY', m.noise(o, 9, 3), .4)), .5, .03)); me.materials.append(m.m); return place(bm, xy, a, size[2]/2-.02)
def napkin(key, mat, size, xy, a=0., how='drop', seed=1, colliders=None, z=0., nu=104):
    """let go from the fingers twice: first it hangs from one pinched point, then it falls and folds up on the table. how='toss': thrown flat, half unfolded"""
    r = np.random.default_rng(seed); nv = max(8, int(nu*size[1]/size[0])); U, V = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); uv = np.stack([U*size[0], V*size[1]], -1).reshape(-1, 2); X, Y = (U-.5)*size[0], (V-.5)*size[1]; ph = r.uniform(0, TAU, 8); wob = .5*np.sin(X*.5+ph[0])*np.sin(Y*.37+ph[1])+.4*np.sin(X*.9+Y*.6+ph[2]); f = grid_faces(nu, nv)
    if how == 'drop':
        c = np.array([r.uniform(-.12, .12)*size[0], r.uniform(-.12, .12)*size[1]]); d = np.hypot(X-c[0], Y-c[1]); pin = np.where(d.ravel() < 1.1)[0]
        A = cloth(key+'_a', lambda: mesh('nap', np.stack([X, Y, 30.+wob], -1).reshape(-1, 3), f, mat, True, None, uv), (), 46, .9, 14., .28, 8, None, pin); q = np.empty(len(A.data.vertices)*3, np.float32); A.data.vertices.foreach_get('co', q); q = q.reshape(-1, 3); bpy.data.objects.remove(A); q = q-[c[0], c[1], q[:, 2].min()-.8]; t = Matrix.Rotation(r.uniform(.25, .5), 3, Vector((math.cos(ph[3]), math.sin(ph[3]), 0))); q = q@np.array(t).T; q[:, 2] -= q[:, 2].min()-.6; pl = rbox('pl', (160, 160, 4), .1, None, None, 1, (0, 0, -2)); bpy.context.view_layer.update()
        o = cloth(key+'_b', lambda: mesh('nap', q, f, mat, True, None, uv), (pl,), 95, .9, 14., .28, 10); bpy.data.objects.remove(pl); o.location = (*xy, z+.02); o.rotation_euler = (0, 0, a)
    else:
        k = r.uniform(.8, 1.2, 4); px = X*.70+1.6*np.sin(Y*.18+ph[0]); py = Y*.74+1.7*np.sin(X*.2+ph[1]); pz = 7.5+k[0]*2.6*np.sin(X*.30+ph[2])*np.cos(Y*.10+ph[3])+k[1]*2.2*np.sin(Y*.28+ph[4])+.9*np.sin(X*.7+Y*.5)+.12*X; ca, sa = math.cos(a), math.sin(a); W_ = np.stack([px*ca-py*sa+xy[0], px*sa+py*ca+xy[1], pz], -1).reshape(-1, 3); own = colliders or [rbox('pl', (200, 200, 4), .1, None, None, 1, (0, 0, -2))]; bpy.context.view_layer.update(); o = cloth(key, lambda: mesh('nap', W_, f, mat, True, None, uv), own, 85, .7, 14., .26, 10); 
        if not colliders: bpy.data.objects.remove(own[0])
        o.location = (0, 0, z)
    return thicken(o, .085)
def scrunch(key, mat, size, xy, a=0., seed=1, r1=4.2, nu=104, z=0., k=.62, colliders=None):
    """a napkin balled up in a fist and put down: some points are dragged together, the rest has to follow; then it springs open a little on the table"""
    r = np.random.default_rng(seed); nv = max(8, int(nu*size[1]/size[0])); U, W_ = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); uv = np.stack([U*size[0], W_*size[1]], -1).reshape(-1, 2); X, Y = (U-.5)*size[0], (W_-.5)*size[1]; ph = r.uniform(0, TAU, 8); P0 = np.stack([X, Y, 14.+.6*np.sin(X*.5+ph[0])*np.sin(Y*.37+ph[1])+.5*np.sin(X*.9+Y*.6+ph[2])], -1).reshape(-1, 3); f = grid_faces(nu, nv); fa = f'{CACHE}/{key[:8]}_a.npy'
    if not os.path.exists(fa):
        sc = bpy.context.scene; sc.frame_set(1); o = mesh('nap', P0, f, None, True, None, uv); g = [(u, v) for u in np.linspace(.06, .94, 5) for v in np.linspace(.06, .94, 5)]; pin = [int(np.clip(round((u+r.normal(0, .03))*(nu-1)), 0, nu-1))*nv+int(np.clip(round((v+r.normal(0, .03))*(nv-1)), 0, nv-1)) for u, v in g]; P1 = P0.copy()
        for i in pin: d = r.normal(0, 1, 3); d /= np.linalg.norm(d); q = P0[i]*[1, 1, 0]; P1[i] = q*[.20, .20, 0]+d*r1*r.uniform(.35, 1.)*[1, 1, .62]+[0, 0, 14.]
        o.shape_key_add(name='Basis'); kb = o.shape_key_add(name='fist'); kb.data.foreach_set('co', P1.astype(np.float32).ravel()); kb.value = 0.; kb.keyframe_insert('value', frame=1); kb.value = 1.; kb.keyframe_insert('value', frame=46); vg = o.vertex_groups.new(name='pin'); vg.add(pin, 1., 'REPLACE'); m = o.modifiers.new('cl', 'CLOTH'); st = m.settings; st.quality = 10; st.mass = .2; st.tension_stiffness = st.compression_stiffness = 14; st.shear_stiffness = 5; st.bending_stiffness = .5; st.tension_damping = st.compression_damping = 6; st.air_damping = 1.; st.vertex_group_mass = 'pin'; c = m.collision_settings; c.use_self_collision = True; c.self_distance_min = .14; c.collision_quality = 4; m.point_cache.frame_start = 1; m.point_cache.frame_end = 54; g0 = sc.gravity[:]; sc.gravity = (0, 0, -20.)
        for k in range(1, 53): sc.frame_set(k)
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', v); np.save(fa, v); sc.gravity = g0; bpy.data.objects.remove(o); sc.frame_set(1); print('BALLED', key, flush=True)
    q = np.load(fa).reshape(-1, 3)*k; q = q-[*q.mean(0)[:2], q[:, 2].min()-.5]
    if colliders: q = q@np.array(Matrix.Rotation(a, 3, 'Z')).T+[*xy, z]; o = cloth(key+'_b', lambda: mesh('nap', q, f, mat, True, None, uv), colliders, 60, 2.4, 16., .25, 10); return thicken(o, .06)
    pl = rbox('pl', (160, 160, 4), .1, None, None, 1, (0, 0, -2)); bpy.context.view_layer.update(); o = cloth(key+'_b', lambda: mesh('nap', q, f, mat, True, None, uv), (pl,), 60, 2.4, 16., .25, 10); bpy.data.objects.remove(pl); o.location = (*xy, z+.02); o.rotation_euler = (0, 0, a); return thicken(o, .06)
def sharpener(xy, a):
    """the little metal wedge, and what came out of it"""
    m = M_metal('mag', (.56, .56, .57), .34, 1., 'X'); b = rbox('shp', (2.5, 1.5, 1.05), .07, m, None, 3); 
    for v in b.data.vertices: v.co.y *= 1-.10*(v.co.x+1.25); v.co.z -= .10*(v.co.x+1.25)*(v.co.z > 0)
    st = M_metal('bld', (.66, .67, .68), .14, .5, 'X'); bl = rbox('bld', (2.3, .85, .05), .01, st, None, 1, (0, -.10, .43), (0, .10, 0)); sc = cyl('scr', .24, .10, M_metal('scr', (.60, .48, .28), .25), None, (.1, -.08, .44), .03, 24); g = empty('sharp', None, (*xy, .53)); g.rotation_euler = (0, 0, a); parent([b, bl, sc], g); return g
def shavings(spots, col, seed=0):
    r = np.random.default_rng(seed); m = Mat('shav', rough=.8, spec=.2); uv = sep(m, m.coord('UV')); n = m.noise(comb(m, m.math('MULTIPLY', uv[0], 3.), m.math('MULTIPLY', uv[1], 14.), 0.), 2., 3, .7); w = m.mix(n, (.70, .47, .27), (.50, .29, .14)); m.to('base', m.mix(m.math('GREATER_THAN', uv[1], .90), w, col)); tr = m.n('ShaderNodeBsdfTranslucent', {'Color': (.70, .45, .24)}); x = m.n('ShaderNodeMixShader', {0: .3, 1: m.b.outputs[0], 2: tr.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); out = []
    for px, py in spots:
        T_ = r.uniform(2.2, 7.5); t = np.linspace(0, T_, int(30*T_)); v = np.linspace(0, 1, 6); A, B = np.meshgrid(t, v, indexing='ij'); R0 = r.uniform(.22, .34); Lw = r.uniform(.45, .75); rad = R0+B*Lw*(.80+.06*np.sin(A*6))+A*.035; z = B*Lw*-.55+A*.10+.03*np.sin(A*9); V_ = np.stack([rad*np.cos(A), rad*np.sin(A), z], -1).reshape(-1, 3); e = Euler((r.uniform(-.6, .6)+math.pi*r.integers(0, 2), r.uniform(-.6, .6), r.uniform(0, 6))).to_matrix(); V_ = V_@np.array(e).T; V_[:, 2] -= V_[:, 2].min(); o = mesh('shav', V_, grid_faces(len(t), 6), m.m, True, None, np.stack([A/3, B], -1).reshape(-1, 2)); o.location = (px, py, .01); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .018; out.append(o)
    return out
def chair(xy, a, mat, seat=-29.):
    """a plain spindle-back; only its seat, back and shadow are ever seen, out of focus"""
    g = empty('chair', None, (*xy, 0)); g.rotation_euler = (0, 0, a); P = [rbox('seat', (42, 41, 3.2), 1.2, mat, None, 5, (0, 0, seat))]
    for sx in (-1, 1):
        q = tube(catmull([(sx*17, 17, seat), (sx*18.5, 20, seat+18), (sx*19, 24.5, seat+44)], 8), 1.35, 14); P.append(mesh('post', q[0], q[1], mat))
        for sy in (-1, 1): q = tube(np.array([(sx*16, sy*15, seat), (sx*17.5, sy*17, seat-22), (sx*19, sy*19, -75.)]), np.array([1.7, 1.9, 1.25]), 14); P.append(mesh('leg', q[0], q[1], mat))
    for i in range(6): x = -13+i*5.2; q = tube(np.array([(x, 18, seat), (x*1.05, 21.2, seat+22), (x*1.09, 24.2, seat+42)]), np.array([.62, .85, .6]), 10); P.append(mesh('spin', q[0], q[1], mat))
    b = rbox('crest', (44, 2.0, 8.5), .9, mat, None, 5, (0, 24.6, seat+45)); P.append(b); s = b.modifiers.new('b', 'SIMPLE_DEFORM'); s.deform_method = 'BEND'; s.angle = math.radians(-14); s.deform_axis = 'Z'; [setattr(q, 'parent', g) for q in P]; return g
def notebook(xy, a, col, z=0., size=(20.5, 27.), t=1.1, wire=True, seed=0):
    g = empty('nb', None, (*xy, z)); g.rotation_euler = (0, 0, a); pg = Mat('nbp', base=(.72,.70,.64), rough=.9); po = sep(pg, pg.coord('Object')); pg.to('Normal', pg.bump(pg.noise(comb(pg, pg.math('MULTIPLY', po[0], .3), pg.math('MULTIPLY', po[1], .3), pg.math('MULTIPLY', po[2], 50.)), 1., 3, .7), .8, .02)); m = Mat('nbc', rough=.55, spec=.3); o = m.coord('Object'); n = m.noise(o, 1.1, 5, .7); wornc = tuple(min(1, q*1.5+.14) for q in col); edge_wear(m, m.mix(m.math('MULTIPLY', n, .35), col, tuple(q*.75 for q in col)), wornc, .22, .8); m.to('rough', smudge(m, o, .56, .16, .1))
    P = [rbox('pg', (size[0]-.5, size[1]-.3, t-.12), .05, pg.m, None, 2, (0, 0, t/2)), rbox('cv', (*size, .06), .02, m.m, None, 2, (0, 0, t-.02)), rbox('cb', (*size, .06), .02, m.m, None, 2, (0, 0, .03))]
    if wire: w = M_metal('wire', (.62,.62,.62), .22); v = [tube(np.array([(-size[0]/2+.35+(t*.72)*math.cos(q)-.25, y+.12*q/TAU, t/2+(t*.72)*math.sin(q)) for q in np.linspace(-2.6, 2.4, 22)]), .045, 6) for y in np.arange(-size[1]/2+1, size[1]/2-1, .84)]; v = join(v); P.append(mesh('wire', v[0], v[1], w))
    [setattr(q, 'parent', g) for q in P]; return g

# ================================================================== the room behind
FLOOR = -75.
def room_shell(state):
    """walls, ceiling and floor all round; one window over the sink, one in the left corner (homework) or a door to the hall (late)"""
    c = coll('room'); wall = M_wall('wall', (.50,.455,.385)); trim = M_paint('trim', (.56,.53,.46), .42); day = state.startswith('homework'); late = state.startswith('late')
    X0, X1, Y0, Y1, ZT = -200., 270., -250., 232., 172.; W = coll('walls')
    fl = M_timber('floor', (.30,.185,.105), (.115,.060,.030), 9., 0, .4, .34, 0., 1.2, 5.); rbox('floor', (X1-X0+40, Y1-Y0+40, 4), 0, fl, c, 1, ((X0+X1)/2, (Y0+Y1)/2, FLOOR-2)); rbox('ceil', (X1-X0+60, Y1-Y0+60, 6), 0, M_wall('ceil', (.62,.60,.55)), c, 1, ((X0+X1)/2, (Y0+Y1)/2, ZT+3))
    rbox('front', (X1-X0+40, 8, ZT-FLOOR), 0, wall, c, 1, ((X0+X1)/2, Y0-4, (ZT+FLOOR)/2)); rbox('right', (8, Y1-Y0+40, ZT-FLOOR), 0, wall, c, 1, (X1+4, (Y0+Y1)/2, (ZT+FLOOR)/2))
    window(c, 'y', Y1, (-10, 105), (32, 142), wall, trim, (2, 2), ext=(X0-8, X1+8, FLOOR, ZT))
    if day: window(c, 'x', X0, (86, 214), (14, 150), wall, trim, (3, 2), 13., 2.4, ext=(Y0-8, Y1+8, FLOOR, ZT))
    elif late:                                                 # an opening for the door; the hall behind it
        for a, b, lo, hi in ((Y0-8, DOOR[0], FLOOR, ZT), (DOOR[1], Y1+8, FLOOR, ZT), (DOOR[0], DOOR[1], 128., ZT)): rbox('lw', (12, b-a, hi-lo), 0, wall, c, 1, (X0-6, (a+b)/2, (lo+hi)/2))
        for y in DOOR: rbox('jamb', (15, 5, 203), .3, trim, c, 2, (X0-6, y+(2.5 if y == DOOR[1] else -2.5), FLOOR+101))
        hw = M_wall('hallw', (.60,.52,.40)); rbox('h1', (300, 6, 260), 0, hw, c, 1, (X0-160, 340, 50)); rbox('h2', (6, 420, 260), 0, hw, c, 1, (X0-300, 170, 50)); rbox('h3', (300, 420, 6), 0, hw, c, 1, (X0-160, 170, ZT+3)); rbox('h4', (300, 420, 4), 0, fl, c, 1, (X0-160, 170, FLOOR-2)); rbox('h5', (300, 6, 260), 0, hw, c, 1, (X0-160, -30, 50))
    else: rbox('left', (8, Y1-Y0+40, ZT-FLOOR), 0, wall, c, 1, (X0-4, (Y0+Y1)/2, (ZT+FLOOR)/2))
    # the sink run: painted doors, one not quite shut, a stone top, a tea towel over the oven rail
    paint = M_paint('sage', (.185,.215,.195), .38); steel = M_metal('st', (.60,.60,.58), .24, .6, 'X'); brass = M_metal('brass', (.66,.45,.20), .28, .3, 'Z', .5, (.22,.12,.05)); Z = 15.; ct = M_stone('soap', (.105,.103,.098)); rbox('counter', (300, 62, 3.4), .35, ct, c, 3, (60, Y1-31, Z-1.7)); rbox('kick', (300, 48, 80), 0, Mat('kick', base=(.03,.03,.028), rough=.8).m, c, 1, (60, Y1-24, Z-45)); x = -88.
    for i, w in enumerate((44, 48, 60, 50, 46, 48)):
        n0 = len(bpy.data.objects)
        if i == 2:                                             # the oven
            rbox('ovd', (w-.8, 2.6, 50), .5, M_metal('ovs', (.42,.42,.41), .30, .8, 'X'), c, 3, (x+w/2, Y1-61, Z-36)); rbox('ovg', (w-14, .6, 28), .3, Mat('ovg', base=(.012,.012,.013), rough=.06).m, c, 2, (x+w/2, Y1-62.5, Z-38)); q = tube(np.array([(x+6, Y1-66, Z-14.5), (x+w-6, Y1-66, Z-14.5)]), .9, 14); mesh('ovr', q[0], q[1], steel, True, c); rbox('ovp', (w-.8, 2.6, 9), .4, M_metal('ovs2', (.42,.42,.41), .30, .8, 'X'), c, 3, (x+w/2, Y1-61, Z-6))
        else: K.drawer(c, x, w, Z-72, Z-21, Y1-60, paint, brass, 'door', 1 if i % 2 else -1); K.drawer(c, x, w, Z-20.5, Z-4.4, Y1-60, paint, brass, 'drawer')
        x += w
    tw = M_cloth('ttowel', (.66,.62,.54), .12, ((.42,.10,.07), .5, 5.)); U, V = np.meshgrid(np.linspace(0, 1, 60), np.linspace(0, 1, 50), indexing='ij'); fo = 1.3*np.sin(U*17+.6)+.7*np.sin(U*31+2); mesh('ttowel', np.stack([14+U*24+.5*np.sin(V*5), Y1-67.6-fo*(.25+.75*V), Z-13.6-V*(36+2*np.sin(U*3))], -1).reshape(-1, 3), grid_faces(60, 50), tw, True, c, np.stack([U*30, V*40], -1).reshape(-1, 2)).modifiers.new('s', 'SOLIDIFY').thickness = .25
    # what the counter holds, only ever a glint
    K.faucet(c, (44, Y1-14, Z), brass); K.kettle(c, (118, Y1-30, Z), M_stoneware('ket', (.10,.15,.16), rimr=99.), brass).rotation_euler = (0, 0, .8)
    for i in range(3): b = K.bowl(c, (-52, Y1-28, Z+i*2.4), 9.5-.4*i, 7., M_stoneware(f'bw{i}', (.58,.55,.48), rimr=9., seed=i))
    return c
DOOR = (102., 194.6)                                           # along the left wall; hinged on the near side, it opens into the hall
HALL = (-309., 278., 110.)                                     # the hall lamp: seen from Dot at azimuth 138, 15 degrees up

def table(state):
    m = M_table(state.split('_')[0]); t = rbox('table', (214, 88, 3.6), .42, m, None, 6, (TOP[0], TOP[1], -1.8)); a = M_timber('apron', (.33,.20,.105), (.12,.06,.03), 30., 0, .5, .42)
    for y in (-30, 46): rbox('apron', (196, 2.4, 9), .2, a, None, 2, (43, y, -8.2))
    rbox('apron', (2.4, 74, 9), .2, a, None, 2, (-55, 8, -8.2))
    for x, y in ((-54, -29), (-54, 45), (140, -29), (140, 45)): rbox('leg', (7, 7, 72), .5, a, None, 3, (x, y, -39.5))
    ch = M_timber('chairw', (.20,.115,.062), (.075,.036,.018), 30., 0, .5, .40); chair((2., 88.), .12, ch); chair((62., 82.), -.10, ch)
    return t
def pendant(xy=(0., 12.), z=72., aim=(0., 4., 0.), cone=66., col=(1., .77, .53)):
    """an enamel dome with a warm bulb. Returns the parts whose brightness is keyed"""
    e = Mat('enamel', base=(.030,.040,.038), rough=.22, coat=.4).m; w = Mat('inside', base=(.80,.76,.68), rough=.45); w.set('emit', col); w.set('emit_s', .0); r = 17.; P = fillet([(3.2, 14.5), (4.6, 13.6), (11.5, 9.0), (r, 0), (r+.5, -.2)], [0, 2, 9, .2, 0], 9); o = lathe('shade', P[::-1], e, 128); i = lathe('shadein', [(q[0]-.22, q[1]-.15) for q in P], w.m, 128); cp = cyl('cap', 3.4, 4., e, None, (0, 0, 14.3), .5); g = empty('pendant', None, (*xy, z)); q = tube(np.array([(0, 0, 18), (0, 0, 60), (0, 0, 100)]), .28, 8); f = mesh('flex', q[0], q[1], M_black('flex', .7)); parent([o, i, cp, f], g)
    l = bpy.data.lights.new('bulb', 'SPOT'); l.color = col; l.shadow_soft_size = 2.4; l.spot_size = math.radians(cone); l.spot_blend = 1.; b = link(bpy.data.objects.new('bulb', l)); b.location = (xy[0], xy[1], z+3.); b.rotation_mode = 'QUATERNION'; b.rotation_quaternion = look(b.location, aim); b.visible_camera = False; ul = lamp_bulb((xy[0], xy[1], z+24.), 1., col, 5.); g['up'] = ul.name; eb = emission('bulbglow', col, 1.); eb.cycles.emission_sampling = w.m.cycles.emission_sampling = 'NONE'; s = lathe('bulbg', [(0, 1.2)]+[(3*math.sin(t), 4.6-3.2*math.cos(t)) for t in np.linspace(.15, 2.6, 18)]+[(1.4, 9)], eb, 48); s.parent = g; s.visible_shadow = False; s.visible_diffuse = False; return g, b, w.b.inputs['Emission Strength'], next(n for n in eb.node_tree.nodes if n.type == 'EMISSION').inputs[1]

# ================================================================== where things stand
AE, AH = -70., -125.                                           # the azimuth of the top view and of the child at the table edge; the azimuth of the ending
def axes(az): a = math.radians(az); return np.array([-math.sin(a), math.cos(a)]), np.array([-math.cos(a), -math.sin(a)])      # screen right and away, on the table
def E(l, d): r, f = axes(AE); return tuple(r*l+f*d)
SPOTS = dict(stone=(0., 0.), coral=E(11.5, 16.4), yellow=E(28.5, 11.), blue=E(24., -5.))
def V(lens, dist, az, el, down=.55, across=.5, fstop=4., focus=None, at=(0., 0., 2.6), near=4.2):
    """a view that puts Dot's middle at a given place in the frame; focus on its near shoulder unless told otherwise"""
    w = 36/lens*dist; h = w*9/16; a, e = math.radians(az), math.radians(el); r = np.array([-math.sin(a), math.cos(a), 0]); u = np.array([-math.sin(e)*math.cos(a), -math.sin(e)*math.sin(a), math.cos(e)]); t = np.array(at)-r*(across-.5)*w-u*(.5-down)*h; return view(lens, dist, az, el, tuple(t), fstop, focus or (near*math.cos(a), near*math.sin(a), 3.9))

def rigid_rod(L, v0, w0, z0=0., e=.34, mu=.35, g=981., T=1.6, dt=1/4000., r=.37):
    """a pencil thrown up by a knock on the table: a rod in its own vertical plane, struck, falling, clattering. -> times, (x, z, pitch) of its middle"""
    m = 1.; I = L*L/12; x, z, th, vx, vz, w = 0., r, 0., v0[0], v0[1], w0; out = []
    for i in range(int(T/dt)):
        vz -= g*dt; x += vx*dt; z += vz*dt; th += w*dt
        for sg in (-1, 1):
            c, s = math.cos(th), math.sin(th); ex, ez = sg*L/2*c, sg*L/2*s-r
            if z+ez < 0:
                vn = vz+w*ex; vt = vx-w*ez
                if vn < 0: jn = -(1+(e if vn < -9 else 0.))*vn/(1/m+ex*ex/I); jt = max(-mu*jn, min(mu*jn, -vt/(1/m+ez*ez/I))); vz += jn/m; vx += jt/m; w += (ex*jn-ez*jt)/I
                z -= (z+ez)*.5
        if i % 20 == 0: out.append((x, z, th))
    return np.arange(len(out))*dt*20, np.array(out)

# ================================================================== the set
class Table:
    def __init__(s, state):
        s.state = state; b = s.base = 'night' if state == 'star' else 'homework' if state.startswith('dawn') else state.split('_')[0]; dark_room((.0030, .0028, .0026)); s.room = room_shell(b); s.top = table(b); s.lamp, s.bulb, s.shade_e, s.bulb_e = pendant(*dict(night=((-24., -8.), 54., (3., 2., 0.), 74.), dinner=((-2., 30.), 68., (*E(16.5, 4.5), 0.), 47.) if state != 'dinner_one' else ((5., 20.), 66., (0., 1., 0.), 66.)).get(b, ((0., 12.), 72.))); s.ev = .35; s.views = {}; s.pencil = s.fork = s.page = s.door = s.arm = None; s.steel = M_flat(); getattr(s, 'star' if state == 'star' else 'dawn' if state.startswith('dawn') else 'dinner_one' if state == 'dinner_one' else b)(); s.ev = dict(homework=.22, night=.45, dinner=.45 if state != 'dinner_one' else .62, late=.45)[b]
        if hasattr(s, 'still_'+state): getattr(s, 'still_'+state)()
    # ------------------------------------------------------------ light that is keyed
    def pendant_at(s, level, k=None):
        """1 = the evening's light, 0 = off"""
        for o, a, v in ((s.bulb.data, 'energy', (78000. if s.base == 'night' else 200000.)*level), (bpy.data.objects[s.lamp['up']].data, 'energy', 11000.*level), (s.shade_e, 'default_value', .9*level), (s.bulb_e, 'default_value', 30.*level)):
            setattr(o, a, v)
            if k is not None: o.keyframe_insert(a, frame=k)
    def hall_at(s, openness, k=None):
        """0 = shut, above .05 a line of light appears behind Dot and widens towards us; 1 = it is 18 cm wide and grey Dot stands in it, 1.6 = half as wide again. The door swings away from us"""
        s.door.rotation_euler = (0, 0, math.radians(5.2*ss(0, .08, openness)+4.7*max(0., openness)))
        if k is not None: key(s.door, 'rotation_euler', k)
    # ------------------------------------------------------------ scene 08
    def homework(s):
        s.pendant_at(0.); s.sun = sun(138., 22., 27., (1., .73, .45), .034); s.sun_at(0.)
        g = window_glow((-188, 150, 84), (110, 120), (0, 0, 0), 60000, (.80, .88, 1.)); h = window_glow((47, 220, 88), (100, 100), (0, 20, 0), 45000, (.74, .85, 1.)); f = window_glow((-150, -170, 70), (120, 120), (0, 0, 0), 80000, (1., .90, .78)); [setattr(o, 'visible_glossy', False) for o in (g, h, f)]; sky = emission('sky', (.80, .90, 1.), 1.3); sky.cycles.emission_sampling = 'NONE'
        for nm, q, l in (('sk1', (2, 400, 300), (-300, 150, 90)), ('sk2', (400, 2, 300), (47, 330, 90))): o = rbox(nm, q, 0, sky, None, 1, l); o.visible_shadow = o.visible_diffuse = False
        # the page, stood up behind Dot by a hand we do not see
        nu, nv = 61, 79; U, W_ = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv), indexing='ij'); X = U*10.8; Z = W_*27.9; bow = -1.15*(1-U*U)*(.35+.65*W_)+.55*np.sin(U*2.6+.8)*W_*(1-.4*W_)+.10*np.sin(W_*9+U*2); cr = -1.9*np.clip((U-.52)/.48, 0, 1)**2*np.clip(1-W_/.22, 0, 1)**1.6-1.2*np.clip((-U-.62)/.38, 0, 1)**2*np.clip(1-W_/.16, 0, 1)**1.6; Y = bow+cr; Z = Z+.35*np.clip((U-.52)/.48, 0, 1)**2*np.clip(1-W_/.22, 0, 1)**1.6+.02
        base = np.stack([X, Y, Z], -1); s.pmat = M_page(page_img(False) if s.state not in ('homework_plain', 'homework_drawn') else picture('pg_'+s.state, 2160, 2790, 'DONE = False\n'+(PLAIN_CODE if s.state == 'homework_plain' else DRAWN_CODE)), picture('page_back', 1080, 1395, BACK_CODE) if s.state != 'homework_drawn' else picture('blankb', 108, 140, 'pass')); s.page = mesh('page', base.reshape(-1, 3), grid_faces(nu, nv), s.pmat, True, None, np.stack([(U+1)/2, W_], -1).reshape(-1, 2)); s.page.shape_key_add(name='Basis'); q = W_*(1-W_)*4
        for nm, d in (('ripple', [0*X, .30*np.sin(U*3.4+W_*5.)*(.25+.75*q), 0*X]), ('flap', [0*X, .34*np.cos(U*5.2-W_*7.5)*(1-.7*W_), 0*X]), ('whip', [1.2*(1-W_)**2*4., -5.5*(1-W_)**1.6*(1+.3*U)+2.2*np.sin(U*2.2)*(1-W_), 2.2*(1-W_)**2])): kb = s.page.shape_key_add(name=nm); kb.slider_min = -3; kb.slider_max = 3; kb.data.foreach_set('co', (base+np.stack(d, -1)).reshape(-1).astype(np.float32))
        s.page.rotation_mode = 'QUATERNION'
        # the arm whose shadow lies over one corner; only the sun ever sees it
        d = np.array([math.cos(math.radians(138))*math.cos(math.radians(22)), math.sin(math.radians(138))*math.cos(math.radians(22)), math.sin(math.radians(22))]); P = [np.array([x, 7.6, z])+d*24 for x, z in ((22., 3.5), (14.5, 7.2), (8.5, 11.4), (3.5, 16.), (0.5, 20.5))]; v = tube(catmull(P, 10), np.interp(np.linspace(0, 1, 41), [0, .5, .75, .88, 1], [4.0, 3.2, 2.4, 3.6, 3.0]), 20); s.arm = mesh('arm', v[0], v[1], M_black('arm', .9), True); s.arm.visible_camera = s.arm.visible_glossy = s.arm.visible_diffuse = s.arm.visible_transmission = False
        s.page_at(2.3); s.dot = dot('stone', lift=.40, lean=math.radians(8), toward=90., level=1.9); s.dots = dict(stone=s.dot)
        # what a boy of eight has round him
        s.pencil = pencil((8.7, -2.4), math.radians(17), seed=2); s.eraser = eraser((-10.4, .6), .5); pencil((-15.5, 10.5), math.radians(28), 13.2, (.10, .30, .16), True, 7); pencil((-19.5, 4.2), math.radians(75), 11., (.52, .06, .045), True, 9); notebook((-27., 20.), .22, (.075, .135, .235), seed=1); notebook((-26., 21.), .10, (.40, .085, .05), 1.12, (17.8, 23.), .7, False, 2)
        cp = cup((23., 25.), M_mug('mugA', (.60, .565, .49), (.26, .14, .07), 3.), 2.2); [setattr(q, 'location', (23+dx, 25+dy, 2)) or setattr(q, 'rotation_quaternion', Euler((0, -math.pi/2-t, a)).to_quaternion()) for q, dx, dy, t, a in ((pencil((0, 0), 0, 15.5, (.09, .20, .42), False, 21), 1., .6, .14, .4), (pencil((0, 0), 0, 16.6, (.80, .42, .05), True, 22), -.8, .4, .16, 2.6), (pencil((0, 0), 0, 14., (.55, .09, .06), False, 23), .2, -1., .12, 4.4))]
        sharpener((14.2, 3.4), .7); shavings([(15.6, 1.6), (12.4, 5.2), (16.8, 4.9), (13.2, .9), (17.4, 2.6), (11.6, 3.1), (15.2, 6.4)], (.78, .40, .05), 5)
        lb = mesh('lab', np.array([(-4.2, -2.6, 0), (4.2, -2.6, 0), (4.2, 2.6, 0), (-4.2, 2.6, 0)]), np.array([(0, 1, 2, 3)]), M_paper('lab', picture('label', 840, 520, "D.rounded_rectangle((14, 14, W-14, H-14), 30, outline=(150, 40, 30), width=8); D.text((W/2, 170), 'Math', font=font('hand', 190), fill=(45, 48, 60), anchor='mm'); D.line((90, 300, W-90, 300), fill=(170, 170, 170), width=4); D.text((W/2, 400), 'Theo   3B', font=font('hand', 110), fill=(45, 48, 60), anchor='mm')")), False, None, np.array([(0, 0), (1, 0), (1, 1), (0, 1)])); lb.location = (-25.5, 23., 1.84); lb.rotation_euler = (0, 0, .13)
        plate((33., 8.), M_stoneware('side', (.30, .36, .36), (.20, .12, .07), 9.2, .3, None, seed=4), 0., 0., 9.4); r = np.random.default_rng(4); tr = bvh([s.top, s.eraser]+[o for o in bpy.data.objects if o.name.startswith(('plate', 'cv'))])
        rub = Mat('rubcrumb', base=(.38, .20, .19), rough=.9).m; H = coll('rubs', hidden=True); R = [mesh('rub', *(lambda q: (q[0], q[1]))(tube(catmull([(-.5, 0, 0), (-.2, .10*k, .05), (.2, -.12, .02), (.5, .06*k, 0)], 5), np.array([.05]+[.16]*14+[.05]), 7)), rub, True, H) for k in (-1, 1, 2)]; pts = [(x, y) for x, y in np.vstack([r.normal((-8.6, .6), (1.8, 1.6), (70, 2)), r.normal((-11, 5), (4, 3), (50, 2)), r.normal((9, 2), (4, 4), (30, 2))]) if math.hypot(x, y) > 5.6 and abs(y-7.6) > .4]; scatter(R, pts, tr, .37, (.10, .42), 3, 'rubs')
        s.crumbs([(x, y) for x, y in np.vstack([r.normal((33, 8), 4.5, (60, 2)), r.uniform((-22, -12), (24, 6), (60, 2))]) if math.hypot(x, y) > 5.4], tr, (.03, .20), 5)
        fo = (0., -1.6, 4.3); s.views = dict(land=V(50, 44, -68, 31, .745, .5, 16., fo), ask=V(50, 41.5, -80, 31, .74, .5, 16., fo), think=V(50, 38.5, -100, 31, .735, .5, 16., fo), ohh=V(50, 36, -116, 31, .73, .5, 16., fo), hot=V(85, 26, -92, 24, .60, .5, 16., (0, 2.5, 4.2)))
    def sun_at(s, t, k=None):
        """t seconds since 41.5: the bar of sun creeps over the knit, a stitch at a time; from 45.7 to 47.6 it comes up behind the page"""
        point_sun(s.sun, 138.+.42*(t-3.), 22.-.10*(t-3.), k); s.sun.data.energy = 27.*(.70+.38*ss(4.2, 6.1, t))
        if k is not None: s.sun.data.keyframe_insert('energy', frame=k)
    def page_at(s, t, k=None):
        """seconds since the page was stood up (41.6). It drops in and settles (0 - .25), trembles in a small grip until 5.1 (46.7), then is perfectly still. The arm's shadow draws back from the 1/4 between 4.0 and 6.0"""
        a = ss(0., .10, t)*(1-ss(4.4, 5.1, t)); n = lambda f, p: math.sin(TAU*f*t+p); tr = a*(.62*n(6.7, 0)+.38*n(9.3, 1.1)+.55*n(1.1, .4)); drop = (1-spring(t+.02, 4.5, .5)) if t < 1.2 else 0.; q = Quaternion((1, 0, 0), math.radians(-6.5)+a*math.radians(.35)*n(7.9, .7)+math.radians(9)*drop) @ Quaternion((0, 0, 1), math.radians(-3.)+a*math.radians(.30)*n(5.3, 2.)); s.page.location = (.9+.035*tr, 7.7, max(0., 1.6*drop)+.012*a*abs(n(8.3, 0))); s.page.rotation_quaternion = q; kb = s.page.data.shape_keys.key_blocks
        kb['ripple'].value = .55*a*n(7.1, .3)+.35*drop; kb['flap'].value = .50*a*n(9.7, 1.9)+.8*drop; kb['whip'].value = 0.; up = ss(4.0, 6.0, t); s.arm.location = (3.4*up+.12*tr, 0, 4.6*up+.10*tr)
        if k is not None: key(s.page, 'location', k); key(s.page, 'rotation_quaternion', k); [b.keyframe_insert('value', frame=k) for b in kb[1:]]; key(s.arm, 'location', k)
    def page_whip(s, t, k=None, view=None):
        """seconds since 48.1. The page is snatched up over Dot and crosses 6 cm in front of the lens from right to left; it leaves the table at once, swells towards us from the right, fills the frame from about .20 to .35 and is gone by .40. view: the camera at that moment (default: views['ohh'])"""
        v = view or s.views['ohh']; C = np.array(orbit(v['tgt'], v['az'], v['el'], v['dist'])); f = np.array(v['tgt'])-C; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f); m = Matrix((r, f, u)).transposed(); q1 = m.to_quaternion() @ Quaternion((0, 0, 1), .16); P0 = np.array([.9, 7.7, 0.]); q0 = Quaternion((1, 0, 0), math.radians(-6.5)) @ Quaternion((0, 0, 1), math.radians(-3.)); k0 = ss(0, .05, t); w = ss(0, .17, t)
        D = path([(0, 44.), (.06, 39.), (.12, 25.), (.18, 10.), (.23, 6.4), (.35, 6.2), (.45, 8.), (.6, 12.)], t); x = path([(0, 0.), (.06, 3.), (.12, 6.), (.17, 8.6), (.215, 7.6), (.35, -8.5), (.44, -34.), (.6, -90.)], t); y = path([(0, 0.), (.06, 2.5), (.12, -3.5), (.18, -13.), (.24, -14.), (.6, -13.)], t); p = P0*(1-k0)+(C+f*D+r*x+u*y)*k0
        s.page.location = p; q = q0.slerp(q1, w); s.page.rotation_quaternion = q; kb = s.page.data.shape_keys.key_blocks; kb['ripple'].value = 1.4*math.sin(t*38)*w; kb['flap'].value = 1.2*math.sin(t*46+1)*w; kb['whip'].value = .9*ss(.0, .10, t)*(1-.8*ss(.13, .21, t)); s.arm.location = (-9, 0, 12+60*w)
        if k is not None: key(s.page, 'location', k); key(s.page, 'rotation_quaternion', k); [b.keyframe_insert('value', frame=k) for b in kb[1:]]; key(s.arm, 'location', k)
    def still_homework_end(s): s.page_at(6.0); s.sun_at(6.)
    def still_homework_wipe(s): s.page_whip(.235); s.sun_at(6.6)
    # ------------------------------------------------------------ scenes 13, 14
    def crumbs(s, pts, tree, size, seed, pale=(.76, .58, .36), brown=(.36, .175, .070), name='crumbs', n=5, res=(12, 8), sink=.27): return scatter(bits(M_crumb(name, pale, brown), n, seed, res), pts, tree, sink, size, seed, name)
    def night(s):
        s.pendant_at(1.); s.dot = dot('stone', level=2.); s.dots = dict(stone=s.dot); s.moon(.35, 0., (.74, .72, .72)); pg = M_page(page_img(True), picture('page_back', 1080, 1395, BACK_CODE), .10, 'pageflat'); s.sheet = place(sheet('hw', 21.6, 27.9, pg, .55, 5, 60, 78), (-12.6, 21.3), -.30, .02)
        s.pencil = pencil((-7.1, 2.0), math.radians(163), seed=2); s.fork = fork(s.steel); s.fork['at'] = (7.6, 12.6, math.radians(-68)); s.fork_at(9.); r = np.random.default_rng(7); a = M_stoneware('plA', food=picture('food1', 1350, 1350, 'SEED = 3\n'+PLATE_CODE, 'Non-Color')); p = plate((44., 14.), a, 0, 1.); c = cup((-31., 30.), M_mug('mugA', (.60, .565, .49), (.26, .14, .07), 3.), 2.6); s.nap = napkin('tb_napA', M_napkin('nap1', (.60, .57, .50), 38., 38., ((.10, .16, .25), .5, 12.)), (38., 38.), (17., 35.), .6, 'drop', 3)
        tr = bvh([s.top, s.sheet, p]); ok = lambda P: [(x, y) for x, y in P if math.hypot(x, y) > 5.3]; s.crumbs(ok(np.vstack([r.normal((6, -4), (4, 3), (90, 2)), r.normal((-7, -5), (4, 3), (60, 2)), r.normal((9, 9), (6, 4), (120, 2)), r.uniform((-30, -30), (40, 40), (160, 2)), r.normal((44, 14), 6, (60, 2))])), tr, (.03, .26), 5); s.crumbs(ok(r.normal((4, 4), (9, 8), (22, 2))), tr, (.25, .62), 6, name='chunks', res=(26, 18)); s.pencil_jump(9.)
        s.views = dict(slam_in=V(50, 30, -50, 22, fstop=9.), slam=V(50, 30, -80, 22, fstop=9.), slam_out=V(50, 30, -108, 22, fstop=9.), back_in=V(70, 38, -128, 27, fstop=9.), huh=V(85, 45, -100, 30, fstop=10.))
    def dawn(s):
        """the opening's table (state 'dawn') and the same table with six of them ('dawn6'). curtain_at(o) draws the curtain: 0 shut, 1 open; the edge of the sun crosses the table from left to right"""
        s.pendant_at(0.); s.sun = sun(138., 25., 30., (1., .84, .64), .012); s.wg = [window_glow((-188, 150, 84), (110, 120), (0, 0, 0), 0, (.84, .91, 1.)), window_glow((47, 220, 88), (100, 100), (0, 20, 0), 0, (.80, .89, 1.)), window_glow((-150, -170, 70), (120, 120), (0, 0, 0), 0, (.92, .93, 1.))]; [setattr(o, 'visible_glossy', False) for o in s.wg]
        sk = emission('sky', (.80, .90, 1.), 1.3); sk.cycles.emission_sampling = 'NONE'; s.skye = next(q_ for n_ in sk.node_tree.nodes for q_ in n_.inputs if q_.name in ('Strength', 'Emission Strength'))
        for nm, q, l in (('sk1', (2, 400, 300), (-300, 150, 90)), ('sk2', (400, 2, 300), (47, 330, 90))): o = rbox(nm, q, 0, sk, None, 1, l); o.visible_shadow = o.visible_diffuse = False
        cu = Mat('curtain', base=(.10, .095, .085), rough=.95).m; s.cur = rbox('curtain', (1.2, 330., 260.), 0, cu, None, 1, (-191., 0., 60.))
        six = s.state.startswith('dawn6'); K_ = dict(stone=(0., 0.), yellow=(-15.5, 9.5), coral=(1.5, 15.), green=(17., 9.), blue=(-16., -7.5), midnight=(16.5, -6.5)) if six else dict(stone=(0., 0.)); s.dots = {c: dot(c, (*p, 0), c == 'stone', level=0. if six else 1.) for c, p in K_.items()}; s.dot = s.dots['stone']
        c = cup((12.4, 9.8) if not six else (33., 20.), M_mug('mugA', (.62, .585, .51), (.26, .14, .07), 3.), 2.4); s.keys((-10.2, -4.2) if not six else (30., -3.), 2.5); r = np.random.default_rng(4); tr = bvh([s.top]); s.crumbs([(x, y) for x, y in r.uniform((-24, -14), (30, 24), (40, 2)) if all(math.hypot(x-p[0], y-p[1]) > 5.6 for p in K_.values())], tr, (.02, .10), 5); s.curtain_at(1.)
        s.views = dict(whole=V(50, 34, -96, 24, .56, .5, 7.), rest=V(50, 44, -92, 22, .58, .5, 8.), six=V(42, 62, -92, 38, .52, .5, 11., (0, 0, 4)), sixlow=V(50, 62, -90, 27, .56, .5, 11., (0, 0, 4)))
    def keys(s, xy, a):
        """a house key and a smaller one on a split ring, with a worn leather tab"""
        g = empty('keys', None, (*xy, 0)); g.rotation_euler = (0, 0, a); br = M_flat('brasskey', (.66, .47, .20), .26); st = M_flat('steelkey', (.56, .56, .55), .24); rg = np.array([(1.25*math.cos(q), 1.25*math.sin(q), .16+.05*math.sin(q*2)) for q in np.linspace(0, TAU, 40, endpoint=False)]); t = tube(rg, .075, 10, True); ob = [mesh('kring', t[0], t[1], st, True)]
        for (m, L, w, ang, z) in ((br, 5.4, 1.15, -.5, .22), (st, 4.7, 1.0, .25, .36)):
            bow = [(w*math.cos(q)*1.05-.2, w*math.sin(q)) for q in np.linspace(math.radians(28), math.radians(332), 26)]; tw = [(L, -.34), (L+.28, 0), (L, .26)]; rr = np.random.default_rng(int(L*10)); cutz = []; x = 1.5
            while x < L-.3: cutz.append((x, -.34)); cutz.append((x+.16, -.34+rr.uniform(.08, .26))); cutz.append((x+.34, -.34)); x += .42
            P = [(.95, -.34)]+cutz+tw+[(.95, .26)]; O = P+[(p[0], p[1]) for p in bow]; cu = bpy.data.curves.new('key', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = .085; cu.bevel_depth = .018
            for pts in (O, [(-.55+.30*math.cos(q), .30*math.sin(q)) for q in np.linspace(0, TAU, 20, endpoint=False)]): sp = cu.splines.new('POLY'); sp.points.add(len(pts)-1); [setattr(sp.points[i], 'co', (p[0], p[1], 0, 1)) for i, p in enumerate(pts)]; sp.use_cyclic_u = True
            k_ = link(bpy.data.objects.new('key', cu)); cu.materials.append(m); k_.location = (1.25*math.cos(ang)+.55*math.cos(ang), 1.25*math.sin(ang)+.55*math.sin(ang), z); k_.rotation_euler = (.05, .035, ang); ob.append(k_)
        le = Mat('tab', base=(.30, .13, .055), rough=.55); lo = le.coord('Object'); le.to('Normal', le.bump(le.noise(lo, 9., 5, .7), .5, .02)); tb = rbox('tab', (3.6, 1.5, .22), .09, le.m, None, 3, (-2.7, -.9, .13), (0, 0, .32)); ob.append(tb); parent(ob, g); return g
    def curtain_at(s, o, k=None, soft=1.):
        """the right-hand edge of what the curtain still covers, in terms of the table: 0 nothing lit, about .5 the sun has reached the near side of Dot, 1 everything"""
        y = 100.+140.*o; s.cur.location.y = y+165.; e = .10+.90*min(1., max(0., o)); en = (60000*e*soft, 45000*e*soft, 80000*e*soft)
        for l, v in zip(s.wg, en):
            l.data.energy = v
            if k is not None: l.data.keyframe_insert('energy', frame=k)
        if k is not None: key(s.cur, 'location', k)
        s.skye.default_value = 1.3*soft
        s.sun.data.energy = 30.*min(1., max(0., o)/.02)
        if k is not None: s.sun.data.keyframe_insert('energy', frame=k)
        if k is not None: s.skye.keyframe_insert('default_value', frame=k)
    def star(s):
        """scene 18: Theo's own. His corrected page stands propped behind yellow Dot, the pencil he pressed so hard with beside it"""
        s.pendant_at(1.); s.dot = dot('yellow', level=2.); s.dots = dict(yellow=s.dot); s.moon(.35, 0., (.74, .72, .72))
        nu, nv = 61, 79; U, W_ = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv), indexing='ij'); bow = -.9*(1-U*U)*(.35+.65*W_)+.42*np.sin(U*2.6+.8)*W_+.08*np.sin(W_*9+U*2); cr = -1.6*np.clip((U-.52)/.48, 0, 1)**2*np.clip(1-W_/.22, 0, 1)**1.6-1.1*np.clip((-U-.62)/.38, 0, 1)**2*np.clip(1-W_/.16, 0, 1)**1.6
        pg = M_page(page_img(True), picture('page_back', 1080, 1395, BACK_CODE), .16, 'pagestar'); s.page = mesh('page', np.stack([U*10.8, bow+cr, W_*27.9+.02], -1).reshape(-1, 3), grid_faces(nu, nv), pg, True, None, np.stack([(U+1)/2, W_], -1).reshape(-1, 2)); s.page.location = (.6, 6.3, .25); s.page.rotation_euler = (math.radians(-64), 0, math.radians(-4))
        # the teacher's star: gold foil, pressed on a little crooked
        g = Mat('foil', base=(1., .60, .10), metal=.45, rough=.36); go = g.coord('Object'); g.to('rough', g.math('MULTIPLY_ADD', g.noise(go, 2.2, 4, .6), .22, .27)).to('Normal', g.bump(g.noise(go, 7., 4, .6), .5, .03)); xs, zs = -.05, 9.15; u_, w_ = xs/10.8, zs/27.9; y0 = -.9*(1-u_*u_)*(.35+.65*w_)+.42*math.sin(u_*2.6+.8)*w_+.08*math.sin(w_*9+u_*2)-.05; V_ = [(xs, y0-.10, zs)]+[(xs+R_*math.sin(a_+.22), y0-(.02 if i % 2 else .0), zs+R_*math.cos(a_+.22)) for i in range(10) for a_, R_ in ((i*math.pi/5, 1.30 if i % 2 == 0 else .56),)]; st = mesh('star', np.array(V_), [(0, 1+i, 1+(i+1) % 10) for i in range(10)], g.m, False); st.parent = s.page
        for i, (c, w, t) in enumerate((((.40, .085, .05), 20., 1.4), ((.075, .135, .235), 21., 1.6), ((.62, .42, .10), 19., 1.2))): notebook((-2.+i*1.1, 28.2+i*.7), .05-.04*i, c, sum((1.4, 1.6, 1.2)[:i])+.02*i, (w, 25.), t, i == 1, 3+i)
        c = cup((13.5, 22.), M_mug('mugA', (.60, .565, .49), (.26, .14, .07), 3.), 2.6); s.pencil = pencil((9.6, -1.2), math.radians(24), seed=2); s.eraser = eraser((-10.8, 1.2), .5); pencil((-17., 6.), math.radians(68), 11., (.52, .06, .045), True, 9); sharpener((15.2, 5.8), .7); shavings([(16.8, 3.6), (13.2, 7.4), (18., 6.6), (14.2, 3.2), (17.6, 4.8)], (.78, .40, .05), 5)
        tr = bvh([s.top, s.eraser]); r = np.random.default_rng(9); ok = lambda P: [(x, y) for x, y in P if math.hypot(x, y) > 5.4 and abs(y-7.4) > .5]; s.crumbs(ok(np.vstack([r.normal((8, -3), (5, 3), (50, 2)), r.normal((-9, -2), (4, 4), (60, 2))])), tr, (.03, .22), 5)
        s.views = dict(a=V(50, 31, -66, 28, fstop=11.), b=V(50, 31, -88, 28, fstop=11.), c=V(50, 31, -111, 28, fstop=11.))
    def pencil_jump(s, t, k=None):
        """seconds since the thump (68.0). The pencil leaps 5 cm, eraser first, clatters down twice by .45, rolls half a turn and lies still at 1.05"""
        o = s.pencil; L = o['L']; 
        if not hasattr(s, 'rod'): s.rod = rigid_rod(L, (6., 100.), 5., e=.6)
        T, P = s.rod; t_ = max(0., t); x, z, th = (np.interp(t_, T, P[:, i]) for i in range(3)) if t_ > 0 else (0., .37, 0.); u = 1-(1-min(1., t_/1.05))**3; a = o['a']+math.radians(11)*u; roll = math.radians(30+180*u); xy = np.array(o['xy'])+np.array([math.cos(o['a']+math.pi/2), math.sin(o['a']+math.pi/2)])*.9*u; q = Quaternion((0, 0, 1), a) @ Quaternion((0, 1, 0), -th) @ Quaternion((1, 0, 0), roll); mid = np.array([xy[0]+math.cos(a)*(L/2+x), xy[1]+math.sin(a)*(L/2+x), z-.04]); p = mid-np.array(q @ Vector((L/2, 0, 0))); q0 = o.rotation_quaternion
        if q0.dot(q) < 0: q.negate()
        o.rotation_quaternion = q; o.location = p
        if k is not None: key(o, 'location', k); key(o, 'rotation_quaternion', k)
    def fork_at(s, t, k=None):
        """seconds since it was knocked (70.25). It rocks on the back of its bowl, the handle ticking on the wood, faster and lower; the last tick is at 1.75 (72.0)"""
        x0, y0, a = s.fork['at']; t0, h = 0., 1.; y = 0.; T = .30
        for i in range(40):
            if t < t0+T: q = (t-t0)/T; y = h*4*q*(1-q); break
            t0 += T; T *= .845; h *= .72
        tilt = math.radians(7.5)*y*(t >= 0); roll = math.radians(5.)*math.exp(-max(t, 0)*2.4)*math.sin(TAU*4.2*max(t, 0))*(0 < t < 1.8); s.fork.rotation_mode = 'QUATERNION'; q = Quaternion((0, 0, 1), a) @ Quaternion((0, 1, 0), -tilt) @ Quaternion((1, 0, 0), roll); pv = Vector((3.0, 0, 0)); p = Vector((x0, y0, .10))+Quaternion((0, 0, 1), a) @ pv-q @ pv; s.fork.rotation_quaternion = q; s.fork.location = p
        if k is not None: key(s.fork, 'location', k); key(s.fork, 'rotation_quaternion', k)
    # ------------------------------------------------------------ scenes 19 - 21
    def moon(s, power, patch=0., sky=(.66, .74, .88)):
        """cool light from the window over the sink"""
        s.sky = window_glow((47, 219, 86), (104, 104), (8, 6, 0), 60000*power, (.42, .60, 1.)); s.sky.visible_glossy = False; e = emission('nightsky', sky, .7*power); e.cycles.emission_sampling = 'NONE'; o = rbox('nsky', (400, 2, 300), 0, e, None, 1, (47, 330, 90)); o.visible_shadow = o.visible_diffuse = False
        if patch: s.moonsun = sun(math.degrees(math.atan2(232, 47)), 21.5, patch, (.46, .64, 1.), .02)
    def four(s, levels):
        C = E(16., 6.)
        s.dots = {c: dot(c, at=(*SPOTS[c], 0), lift=.35, lean=.07, toward=math.degrees(math.atan2(C[1]-SPOTS[c][1], C[0]-SPOTS[c][0])), level=l, fuzz=c == 'stone' or s.base == 'dinner') for c, l in levels.items()}; s.dot = s.dots['stone']
    def dinner(s):
        s.pendant_at(1.); s.moon(.25, 0., (.74, .72, .72)); s.four(dict(stone=2.2, coral=2.2, yellow=2.2, blue=2.2)); food = [picture(f'food{i}', 1350, 1350, f'SEED = {i*7+3 if i else 3}\n'+PLATE_CODE, 'Non-Color') for i in range(3)]; P = [plate(E(-16.5, -10.), M_stoneware('pl0', food=food[0], seed=1), 0, .6), plate(E(-7.5, 28.), M_stoneware('pl1', food=food[1], seed=2), 0, 2.4), plate(E(33.5, 31.), M_stoneware('pl2', food=food[2], seed=3), 0, 4.)]; s.plates = P
        s.pan = bakingpan(E(47., -3.5), math.radians(AE+180+4)); cups = [cup(E(14.7, 2.3), M_mug('mugA', (.60, .565, .49), (.26, .14, .07), 3.), math.radians(42)), cup(E(-11., 8.6), M_mug('mugB', (.115, .165, .175), (.27, .15, .08), 5.), math.radians(150))]
        st = s.steel; F = [fork(st) for _ in range(4)]; r = np.random.default_rng(11)
        t0 = bvh([s.top, s.pan]+P); on = lambda o, l, d, a, com=None: rest(o, E(l, d), math.radians(AE+90+a), t0, com)
        on(F[0], -14.5, -3.2, -58); on(F[1], 20.4, 27.5, -93); on(F[2], 32.2, -13.5, 91); on(F[3], 36., 25., 62); K_ = [knife_(st), knife_(st)]; on(K_[0], -6.5, 21.5, -24, 12.); on(K_[1], 41., -13., 97, 11.); sp = spoon(st); on(sp, 3.0, 9.6, 33); s.flat = F+K_+[sp]
        n1 = M_napkin('nap1', (.60, .57, .50), 38., 38., ((.10, .16, .25), .5, 12.)); s.naps = [scrunch('tb_ballA62', n1, (38., 38.), E(11.0, -11.4), .4, 2), scrunch('tb_ballB62p', n1, (38., 38.), E(28.5, 24.), 2.2, 6, 3.6, z=2.2, colliders=[s.top, P[2]])]
        tr = bvh([s.top, s.pan]+P+s.flat+s.naps); ok = lambda Q: [(x, y) for x, y in Q if all(math.hypot(x-a, y-b) > 5.35 for a, b in SPOTS.values())]; Q = [r.normal(E(*c), w, (n, 2)) for c, w, n in (((-14, -9), 5., 150), ((-6, 24), 5., 130), ((33, 27), 5., 120), ((41, 0), 6., 260), ((2, 9), 5., 60), ((13, 1), 6., 90), ((20, 18), 6., 80), ((2, -9), 5., 90), ((14, 8), 16., 260))]; s.crumbs(ok(np.vstack(Q)), tr, (.03, .30), 5)
        Q = [r.normal(E(*c), w, (n, 2)) for c, w, n in (((-14, -9), 4.5, 12), ((-6, 24), 4., 12), ((33, 27), 4., 10), ((41, 0), 6., 22), ((14, 8), 14., 14))]; s.crumbs(ok(np.vstack(Q)), tr, (.35, 1.15), 6, name='chunks', res=(34, 22), sink=.24)
        top = (*(np.array(E(16.6, 4.4))), 1.5); s.views = dict(grey=V(40, 29, -20, 40, .52, .5, 5.6), climb=view(40, 45, -44, 53, (6.5, 2.5, 2.2), 6.3, (2, 0, 4.)), above=view(40, 62, AE, 65, top, 8., (*E(12, 4), 3.6)), plate=view(85, 60, -60, 50, (*E(-10, -6), 1.), 8., (*E(-10, -6), 1.)), pan=view(85, 60, AE, 55, (*E(40, 0), 1.), 8., (*E(40, 0), .5)), linen=view(85, 55, AE, 50, (*E(13, -5), 2.), 8., (*E(12.2, -9.6), 3.)))
    def dinner_one(s):
        """scene 7 of the third script: one Dot in the middle of what four people have eaten; the pan of cinnamon rolls nearly empty beside it"""
        s.pendant_at(1.); s.moon(.25, 0., (.74, .72, .72)); s.four(dict(stone=2.2)); food = [picture(f'food{i}', 1350, 1350, f'SEED = {i*7+3 if i else 3}\n'+PLATE_CODE, 'Non-Color') for i in range(3)]; P = [plate(E(-17.5, -9.), M_stoneware('pl0', food=food[0], seed=1), 0, .6), plate(E(-8.5, 26.5), M_stoneware('pl1', food=food[1], seed=2), 0, 2.4), plate(E(19.5, 27.), M_stoneware('pl2', food=food[2], seed=3), 0, 4.)]; s.plates = P
        s.pan = bakingpan(E(30., -1.5), math.radians(AE+180+4)); cups = [cup(E(10.6, 12.8), M_mug('mugA', (.60, .565, .49), (.26, .14, .07), 3.), math.radians(42)), cup(E(-10.6, 9.2), M_mug('mugB', (.115, .165, .175), (.27, .15, .08), 5.), math.radians(150)), cup(E(3., -19.), M_mug('mugC', (.60, .565, .49), (.26, .14, .07), 8.), math.radians(200))]
        st = s.steel; F = [fork(st) for _ in range(3)]; r = np.random.default_rng(11); t0 = bvh([s.top, s.pan]+P); on = lambda o, l, d, a, com=None: rest(o, E(l, d), math.radians(AE+90+a), t0, com); on(F[0], -15.5, -2.2, -58); on(F[1], 14.6, 24., -93); on(F[2], 14.2, -13.6, 84); K_ = [knife_(st), knife_(st)]; on(K_[0], -7.5, 20., -24, 12.); on(K_[1], -36., -22., 12, 11.); sp = spoon(st); on(sp, 4.6, 8.4, 33); s.flat = F+K_+[sp]
        n1 = M_napkin('nap1', (.60, .57, .50), 38., 38., ((.10, .16, .25), .5, 12.)); s.naps = [scrunch('tb_ballA62', n1, (38., 38.), E(-7.5, -15.), .4, 2)]
        tr = bvh([s.top, s.pan]+P+s.flat+s.naps); ok = lambda Q: [(x, y) for x, y in Q if math.hypot(x, y) > 5.5]; Q = [r.normal(E(*c), w, (n, 2)) for c, w, n in (((-14, -9), 5., 150), ((-6, 24), 5., 130), ((19, 24), 5., 120), ((28, 2), 6., 260), ((4, 9), 5., 60), ((12, 3), 6., 90), ((2, -9), 5., 90), ((8, 5), 14., 220))]; s.crumbs(ok(np.vstack(Q)), tr, (.03, .30), 5)
        s.views = dict(match=V(50, 41, -60, 31, .735, .5, 16., (0., -1.6, 4.3)), close=V(85, 22, -52, 30, .52, .5, 11.), above=V(40, 60, -47, 65, .52, .5, 8.))
    def late(s):
        s.pendant_at(0.); s.moon(2.5, 1.55); st = window_glow((170, -128, 84), (70, 90), (0, 0, 2), 30000, (.60, .72, 1.)); st.visible_glossy = False;                    # the lamp in the street, through a second window behind us
        s.four(dict(stone=.75, coral=.0, yellow=.0, blue=.0)); wood = M_paint('door', (.50, .47, .40), .4); s.door = empty('door', None, (-206., DOOR[0], 0)); lf = rbox('leaf', (4, DOOR[1]-DOOR[0]-.6, 201), .3, wood, None, 2, (0, (DOOR[1]-DOOR[0])/2, FLOOR+101)); lf.parent = s.door; stop = rbox('stop', (1.5, 1.6, 203), .1, wood, None, 1, (-203.2, DOOR[1]+.3, FLOOR+101))
        l = bpy.data.lights.new('hall', 'POINT'); l.energy = 12500000; l.color = (1., .70, .42); l.shadow_soft_size = 1.3; s.hall = link(bpy.data.objects.new('hall', l)); s.hall.location = HALL; s.hall_at(0.)
        s.cloth = napkin('tb_napC', M_napkin('dish', (.42, .47, .47), 38., 38., None, .14, .8, 0.), (38., 38.), E(43., 2.), 1.0, 'drop', 5); s.mug = cup(E(31., 29.), M_mug('mugA', (.60, .565, .49), (.26, .14, .07), 3.), 1.2); r = np.random.default_rng(3); tr = bvh([s.top]); u = np.linspace(-1, 1, 90); sw = [E(17+13*q+r.normal(0, .5), -11.5+5*q*q+abs(r.normal(0, .7))) for q in u]; s.crumbs([(x, y) for x, y in sw+[tuple(q) for q in r.uniform((-20, -20), (40, 40), (50, 2))] if all(math.hypot(x-a, y-b) > 5.4 for a, b in SPOTS.values())], tr, (.03, .22), 5)
        top = (*(np.array(E(16.6, 4.4))), 1.5); s.views = dict(above=view(40, 62, AE, 65, top, 8., (*E(12, 4), 3.6)), sink=view(50, 51, AE, 46, tuple(np.array((*E(8., 1.8), 2.4))), 5.6, (1.4, -4, 4.)), child=V(65, 40, AE, 24, .56, .5, 4.), child_in=V(65, 37, AE-3, 24, .56, .5, 4.), swing=V(65, 41, -97, 23, .555, .42, 4.), hero=V(65, 46, AH, 22, .56, .32, 4.), hero_in=V(65, 42, AH-2, 22, .56, .32, 4.))
    def still_night_jump(s): s.pencil_jump(.11)
    def still_night_rock(s): s.fork_at(.15)
    def still_homework_whip(s): s.page_whip(.104); s.sun_at(6.6)
    def still_late_ajar(s): s.hall_at(.35); s.dots['stone'].light(level=1.)
    def still_late_hall(s): s.hall_at(1.); s.dots['stone'].light(level=1.2)
    def still_late_end(s): s.hall_at(1.); [d.light(level=l) for d, l in zip(s.dots.values(), (2.4, 1.5, 1.5, 1.5))]
