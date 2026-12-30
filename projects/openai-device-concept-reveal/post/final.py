"""python post/final.py FRAMES OUT.mp4 [step] [from_s] [to_s]     join the scenes, grade, subtitles, title, encode with the mix.  SUBS=0 without subtitles"""
import sys, os, json, math, subprocess, functools; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); sys.path[:0] = ['post', '.']
import cv2, numpy as np; from exr import read, size; from grade import grade; import cut, subs, ending; from PIL import Image, ImageDraw, ImageFont; from multiprocessing import Pool
cv2.setNumThreads(1); D, OUT = sys.argv[1:3]; STEP = int(sys.argv[3]) if len(sys.argv) > 3 else 1; fr = cut.fr; LASTF = fr(cut.END); A = fr(float(sys.argv[4])) if len(sys.argv) > 4 else 0; B = fr(float(sys.argv[5])) if len(sys.argv) > 5 else LASTF
_d = next(f'{D}/{s[0]}' for s in cut.SCENES if os.path.isdir(f'{D}/{s[0]}') and any(x.endswith('.exr') for x in os.listdir(f'{D}/{s[0]}'))); W, H = size(_d+'/'+next(x for x in sorted(os.listdir(_d)) if x.endswith('.exr') and x[0].isdigit() and 'part' not in x))[:2]; HN = '/System/Library/Fonts/HelveticaNeue.ttc'
EV = {s[0]: json.load(open(f'{D}/{s[0]}/look.json'))['ev'] for s in cut.SCENES if os.path.exists(f'{D}/{s[0]}/look.json')}
LOOK = dict(open=dict(ev=.05), ring=dict(ev=.05), gleam=dict(ev=.05), threads=dict(ev=.0), pov=dict(ev=.35, bl=.030, contrast=1.22, sat=1.12), laundry=dict(ev=-.10, bl=.012), floor=dict(ev=-.05), fixed=dict(ev=-.05), piano=dict(ev=-.08, bl=.030, contrast=1.22, sat=1.12), dinner=dict(ev=.30, sat=1.10), ntable=dict(ev=.10), nbed=dict(ev=-.25), end=dict(ev=.0), nliving=dict(ev=-.30), nhall=dict(ev=.45), colors=dict(ev=-.18, contrast=1.30, sat=1.42))
SUBS = subs.build() if os.environ.get('SUBS', '1') == '1' else []
E_ = {s[0]: fr(s[2]) for s in cut.SCENES}; O_ = [s[0] for s in cut.SCENES]
def raw(n, f):
    for g in [f]+[f+k*i for i in range(1, 9) for k in (-1, 1)]:
        p = f'{D}/{n}/{g:05d}.exr'
        if os.path.exists(p):
            try: return np.asarray(read(p)[..., :3], np.float32)
            except Exception as e: print('BAD', p, repr(e)[:80], flush=True)
    return None
def rgba(n, f):
    p = f'{D}/{n}/{f:05d}.exr'; w, h, pf = size(p); b = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', pf, '-'], capture_output=True).stdout; t = np.float16 if 'f16' in pf else np.float32; a = np.frombuffer(b, t).reshape(4 if 'gbrap' in pf else 3, h, w).astype(np.float32); return np.stack([a[2], a[0], a[1]], -1), (a[3] if len(a) == 4 else np.ones((h, w), np.float32))[..., None]
def under(n, m, f):
    """the shirt is taken away and the next room lies under it: laid over it in linear light, then graded once"""
    c, a = rgba(n, f); im = raw(m, f); k, q = EV.get(n, .35)+LOOK[n].get('ev', 0), EV.get(m, .35)+LOOK[m].get('ev', 0); im = c+(1-a)*im*2**(q-k); w_ = min(1., max(0., (f-E_[m]+3)/12)); return np.asarray(grade(im, ev=k, contrast=1.20, sat=1.06, vig=.10, bl=.012+.043*w_, grain=.0045, seed=f), np.float32).copy()
@functools.lru_cache(64)
def blades(r10):
    """light through an iris of nine blades"""
    r = r10/10; k = int(np.ceil(r))+1; y, x = np.mgrid[-k:k+1, -k:k+1].astype(np.float32); a = np.arctan2(y, x)+.2; q = np.hypot(x, y); e = r*np.cos(np.pi/9)/np.cos((a % (2*np.pi/9))-np.pi/9); e = .5*e+.5*r; m = np.clip(e-q+.5, 0, 1); m *= .78+.30*(q/max(r, 1))**3; return (m/m.sum()).astype(np.float32)
def focus(im, f):
    """the eye finds its focus: one slow pull"""
    t = f/24-cut.SEES; u = min(1., max(0., (t-.55)/2.65)); d = 1-(u*u*u*(u*(u*6-15)+10)); r = W*.118*d**1.12; z = 1+.085*d; M = np.float32([[z, 0, W/2*(1-z)], [0, z, H*.44*(1-z)]]); im = cv2.warpAffine(np.ascontiguousarray(np.maximum(im, 0), np.float32), M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    if r > .7: im = cv2.filter2D(im, -1, blades(int(round(r*10))), borderType=cv2.BORDER_REPLICATE)
    g = min(1., max(0., t/1.5)); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); v = np.hypot((xx-W/2)/(W/2), (yy-H*.46)/(H/2)*.8); return im*(g*g*(3-2*g))*(1-.55*np.clip((v-.45)/.9, 0, 1)**1.5)[..., None]
def pic(n, f):
    im = raw(n, f); t = f/24
    if im is None: return np.full((H, W, 3), (70, 0, 70), np.float32)
    k = LOOK.get(n, {})
    if n == 'dinner' and t < cut.DUSK+3.3:                                                            # the lamp in the back of a fork must not outshine Dot; and Dot's ring meets the ring of the scene before
        xx = np.linspace(0, 1, W)[None, :, None]; m_ = np.clip((xx-.66)/.015, 0, 1)*np.clip((cut.DUSK+3.3-t)/.6, 0, 1); lu = im.mean(2, keepdims=True); th = .34; g_ = np.where(lu > th, (th+(lu-th)*.10)/np.maximum(lu, 1e-6), 1.); im = im*(1-m_+g_*m_); dx = .021*(1-min(1., max(0., (t-cut.DUSK-.15)/1.3))**2*(3-2*min(1., max(0., (t-cut.DUSK-.15)/1.3)))); im = cv2.warpAffine(np.ascontiguousarray(im, np.float32), np.float32([[1, 0, dx*W], [0, 1, 0]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    if n == 'pov': im = focus(im, f)
    if n == 'open' and t < 12.3: im = np.maximum(im-.0011*min(1., (12.3-t)/.6), 0)
    if n == 'end' and 121.6 < t < 123.3:                                                              # a drop on the table must not flash as the moon passes over it
        loc, r_, u_, f_ = ending.basis(t); q = np.array([13.31, 13.6, 0.])-loc; z = q@f_; x_, y_ = (.5+q@r_/z*ending.LENS/36)*W, H/2-q@u_/z*ending.LENS/36*W; k_ = W/1920
        if -30*k_ < x_ < W+30*k_ and -30*k_ < y_ < H+30*k_: x0, x1, y0, y1 = int(max(0, x_-70*k_)), int(min(W, x_+70*k_)), int(max(0, y_-50*k_)), int(min(H, y_+50*k_)); P = np.array(im[y0:y1, x0:x1]); yy, xx = np.mgrid[y0:y1, x0:x1]; m_ = np.clip(1.6-np.hypot((xx-x_)/(30*k_), (yy-y_)/(20*k_)), 0, 1)[..., None]; md = np.median(P.reshape(-1, 3), 0); im = np.array(im); im[y0:y1, x0:x1] = P*(1-m_)+(P-P+cv2.GaussianBlur(np.clip(P, md*.55, md*1.6), (0, 0), 6*k_))*m_
    if n == 'end' and t > cut.TOP-.6: im = np.maximum(im-.0040*min(1., (t-cut.TOP+.6)/.9), 0)
    return np.asarray(grade(im, ev=EV.get(n, .35)+k.get('ev', 0), contrast=k.get('contrast', 1.20), sat=k.get('sat', 1.06), vig=.10, bl=k.get('bl', .055), grain=.0045, seed=f), np.float32).copy()
# ------------------------------------------------------------------ the room is a picture in the glass of the eye
LENS = 26.; PHI = 2.5; ZD, RD = 3.53, .95
def sst(a, b, x): u = np.clip((x-a)/(b-a), 0, 1); return u*u*(3-2*u)
BIG0 = None; GLINT = 1.0
def bloom(im, a):
    """light that spills over dark edges, as in a real lens pointed at a window"""
    if a <= .002: return im
    b1, b2, b3 = (cv2.GaussianBlur(np.minimum(im, 6.), (0, 0), W*q) for q in (.0045, .016, .055)); return im+a*(.16*b1+.15*b2+.13*b3)
def mixj(n, m, f, a, b): w = (f-a+.5)/(b-a); w = min(1., max(0., w)); return pic(n, f)*(1-w)+pic(m, f)*w
def wipe(n, m, f, a, b, ang='left', soft=.16):
    """the incoming picture is uncovered from one side while something passes the lens"""
    u = (f-a+.5)/(b-a); xx = np.linspace(0, 1, W)[None]; yy = np.linspace(0, 1, H)[:, None]
    if ang == 'left': ed = 1.18-1.36*u+.10*(yy-.5); q = np.clip((ed-xx)/soft+.5, 0, 1)
    else: ed = 1.22-1.62*(u**.9)+.07*np.sin(xx*3.4+.6)+.02*np.sin(xx*11+1.); q = np.clip((ed-yy)/soft+.5, 0, 1)
    q = (q*q*(3-2*q))[..., None].astype(np.float32)*np.ones((H, W, 1), np.float32); a_, b_ = pic(n, f), pic(m, f); return b_*(1-q)+a_*q
def dusk(n, m, f, a, b):
    """the light of one room goes out while the next one is found in the dark"""
    w = (f-a+.5)/(b-a); w = w*w*(3-2*w); return pic(n, f)*(1-w)+pic(m, f)*w
def cloud(n, m, f, a, b):
    """the shadow of a cloud goes through the room, from the window to the far wall; where it is darkest, an hour has gone by"""
    u = (f-a+.5)/(b-a); de = min(1., 5*u, 5*(1-u)); de = de*de*(3-2*de); u = u+.06*math.sin(2*math.pi*u)*-1; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); z = xx/W-(1.62-2.24*u)-.16*(yy/H-.5)+.02*np.sin(yy/H*7+3*u); sh = 1-.66*de*np.exp(-(np.abs(z)/np.where(z > 0, .46, .40))**2.2); q = np.clip(z/.16+.5, 0, 1); q = (q*q*(3-2*q))[..., None]; k = np.stack([sh**1.10, sh**1.0, sh**.88], -1); return (pic(n, f)*(1-q)+pic(m, f)*q)*k
def frame(f):
    n = cut.at(f); j = lambda m, a, b: E_[m]+a <= f < E_[m]+b
    if j('laundry', -6, 5): return dusk('milk', 'laundry', f, E_['laundry']-6, E_['laundry']+5)
    if j('floor', -4, 10): return under('laundry', 'floor', f)
    if j('fixed', -20, 20): return cloud('floor', 'fixed', f, E_['fixed']-20, E_['fixed']+20)
    if j('piano', -2, 2): return mixj('fixed', 'piano', f, E_['piano']-2, E_['piano']+2)
    if j('dinner', -11, 11): return dusk('piano', 'dinner', f, E_['dinner']-11, E_['dinner']+11)
    if j('ntable', -20, 20): return dusk('dinner', 'ntable', f, E_['ntable']-20, E_['ntable']+20)
    return pic(n, f)
# ------------------------------------------------------------------ words on the picture
def soft_text(im, draw, a, col, dark=.62, r=9, gate=None):
    k = H/1080; L = Image.new('L', (W, H), 0); draw(ImageDraw.Draw(L), k); m = np.asarray(L, np.float32)/255; m = m if gate is None else m*gate; sh = cv2.GaussianBlur(m, (0, 0), r*k); sh = np.clip(sh*2.1, 0, 1)*dark+np.clip(cv2.GaussianBlur(m, (0, 0), 2.2*k)*1.5, 0, 1)*.35; sh = np.clip(sh, 0, .85)[..., None]*a; m = m[..., None]*a; return (im*(1-sh))*(1-m)+np.array(col, np.float32)*m
SZ, LH = 52, 64
def subtitle(im, L, dot, a, top=False):
    cx = .33 if ('tonight' in L[0] or 'dryer' in L[0]) else .5                                      # there Dot stands where the words begin
    Y = 186+(len(L)-1)*LH if top else 958
    def draw(d, k):
        f = ImageFont.truetype(HN, round(SZ*k), index=10)
        for i, l in enumerate(L): d.text((W*cx, (Y-(len(L)-1-i)*LH)*k), l, font=f, fill=255, anchor='mm')
    k = H/1080; n = len(L); f_ = ImageFont.truetype(HN, round(SZ*k), index=10); w_ = max(f_.getlength(l) for l in L); y0, y1 = int((Y-(n-1)*LH-40)*k), int((Y+40)*k); x0, x1 = int(W*cx-w_/2-26*k), int(W*cx+w_/2+26*k)
    lum = float(np.percentile(im[y0:y1, max(0, x0):x1].mean(2), 70)); g = .16+float(np.clip((lum-80)/85, 0, 1))*.40
    if g > .02: M = np.zeros((H, W), np.float32); cv2.rectangle(M, (x0, y0), (x1, y1), 1., -1); M = cv2.GaussianBlur(M, (0, 0), 34*k)[..., None]; im = im*(1-g*a*np.clip(M*1.25, 0, 1))
    return soft_text(im, draw, a, (255, 222, 176) if dot else (250, 249, 246))
def fade(t, a, b, i=.18, o=.25): return float(np.clip((t-a)/i, 0, 1)*np.clip((b-t)/o, 0, 1))
LEGAL = 'Unofficial concept film. Not affiliated with OpenAI.'
def small(im, a): return im if a <= .004 else soft_text(im, lambda d, k: d.text((960*k, 1034*k), LEGAL, font=ImageFont.truetype(HN, round(28*k), index=10), fill=255, anchor='mm'), a, (250, 249, 246), .80, 12)
INK = (34, 30, 27)
def ink(im, s_, x, y, px, a, face=10, anchor='mm'):
    if a <= .004: return im
    k = H/1080; L = Image.new('L', (W, H), 0); ImageDraw.Draw(L).text((x*k, y*k), s_, font=ImageFont.truetype(HN, round(px*k), index=face), fill=255, anchor=anchor); m = (np.asarray(L, np.float32)/255*a)[..., None]; return im*(1-m)+np.array(INK, np.float32)*m
# ------------------------------------------------------------------ the ring of light becomes the o of the name
def eio(u, p=3.): u = min(1., max(0., u)); return .5*(2*u)**p if u < .5 else 1-.5*(2-2*u)**p
@functools.lru_cache(4)
def ring_fit(f):
    """centre, radius and width of the rendered ring, in parts of the picture's width"""
    a = pic('end', f).mean(2); m = a > 120; yy, xx = np.nonzero(m); cx, cy = (xx.min()+xx.max())/2, (yy.min()+yy.max())/2; r = np.hypot(xx-cx, yy-cy); return cx/W, cy/W, float(np.mean(r))/W, float(m.sum()/(2*np.pi*np.mean(r)))/W
X_, WT = 212., 5.6; LEFT = 960-(1.01+.22+1.+.15+.58)*X_/2; BASE = 540+X_/2+6
def paths():
    a = np.linspace(-np.pi/2, np.pi/2, 90); h = 1.42*X_; b = LEFT+.27*X_; D_ = [(LEFT, BASE), (LEFT, BASE-h), (b, BASE-h)]+[(b+.74*X_*np.cos(q), BASE-h/2+h/2*np.sin(q)) for q in a]+[(b, BASE), (LEFT, BASE)]
    xt = LEFT+(1.01+.22+1.+.15+.21)*X_; return np.array(D_), np.array([(xt, BASE-1.36*X_), (xt, BASE-.30*X_)]+[(xt+.30*X_-.30*X_*np.cos(q), BASE-.30*X_+.30*X_*np.sin(q)) for q in np.linspace(0, np.pi/2, 40)[1:]]+[(xt+.37*X_, BASE)]), np.array([(xt-.21*X_, BASE-X_), (xt+.33*X_, BASE-X_)]), (LEFT+(1.01+.22+.5)*X_, BASE-X_/2)
def part(P, u):
    """the first u of a line, by length"""
    if u <= 0: return None
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L_ = d[-1]*min(1., u); q = np.linspace(0, L_, max(2, int(L_/4))); return np.stack([np.interp(q, d, P[:, i]) for i in (0, 1)], 1)
CS, XG = np.array([215., 225., 228.], np.float32), np.array([293., 181., 78.], np.float32)                      # colour of the line and of its glow at the hand-over: those of the rendered ring
@functools.lru_cache(1)
def seam():
    """how far the rendered ring lies from the calculated one at the hand-over, and how thick it is: in pixels of a 1920 picture"""
    f0 = fr(cut.ALONE); m = ring_fit(f0); q = ending.ring(f0/24); return m[0]*1920-q[0], m[1]*1920-q[1], m[2]*1920-q[2], m[3]*1920*.867
def sm(u): u = min(1., max(0., u)); return u*u*u*(u*(u*6-15)+10)
@functools.lru_cache(1)
def letters():
    """D and t round an o whose centre is the origin: distance of every point from the nearest line, on a grid of half pixels"""
    PD, PT, PC, (ox, oy) = paths(); yy, xx = np.mgrid[-240:160:.5, -430:350:.5].astype(np.float32); d = np.full(xx.shape, 99., np.float32)
    for P in (PD, PT, PC):
        P = np.asarray(P, np.float32)-(ox, oy)
        for (ax, ay), (bx, by) in zip(P[:-1], P[1:]):
            ux, uy = bx-ax, by-ay; l = ux*ux+uy*uy
            if l > 1e-6: q = np.clip(((xx-ax)*ux+(yy-ay)*uy)/l, 0, 1); d = np.minimum(d, np.hypot(xx-ax-q*ux, yy-ay-q*uy))
    return d.astype(np.float32)
def name(t):
    """after the room has gone: the ring goes on along the camera's own curve and is the o; its light reaches the letters beside it, slowly, from the ring outwards"""
    A0 = cut.ALONE; k = W/1920; cx, cy, r, _, _, _ = ending.ring(t); dx, dy, dr, w0 = seam(); u = 1-sm((t-A0)/2.4); cx, cy, r = cx+dx*u, cy+dy*u, r+dr*u; s_ = r/(X_/2); w = w0*u+WT*s_*(1-u)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = (xx+.5)/k-.5-cx, (yy+.5)/k-.5-cy; di = np.hypot(X, Y); line = lambda d, wd: np.clip((wd/2-d)*k+.5, 0, 1); m = line(np.abs(di-r), w).astype(np.float32); far = di/s_
    g = (t-cut.GLOW)/cut.SPREAD
    if g > 0: h_ = min(1., g); R_ = 146+(252+SOFT)*(.45*h_+.55*h_*h_*(3-2*h_)); v = np.clip((R_-far)/SOFT, 0, 1); v = v*v*(3-2*v); d = cv2.remap(letters(), ((X/s_+430)*2).astype(np.float32), ((Y/s_+240)*2).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=99.); lt = (line(d*s_, w)*v).astype(np.float32)
    else: lt = np.float32(0.)
    on = (far < 124).astype(np.float32); b = np.maximum(m, lt); dim_ = .55+.20*(1-u); B1, B2, B3 = (cv2.GaussianBlur(b, (0, 0), q*k) for q in (5., 17., 52.)); c, wm = np.array([255., 236., 214.], np.float32), np.array([255., 176., 104.], np.float32); c_ = c+(on*u)[..., None]*(CS-c); xg = (cv2.GaussianBlur(m, (0, 0), 11.*k)*u)[..., None]*XG if u > 0 else 0.
    return np.clip(b, 0, 1.15)[..., None]*c_+xg+((B1*.42+B2*.34+B3*.30)*dim_)[..., None]*wm
SOFT = 230.
def end_frame(f):
    t = f/24; A0 = cut.ALONE; w = sm((t-A0+.35)/.70); n_ = name(t) if w > 0 else 0.
    return n_ if w >= 1 else frame(f)*(1-w)+n_*w
def one(f):
    t = f/24; im = end_frame(f) if t > cut.ALONE-.36 else frame(f); im = small(im, .80*fade(t, .20, 1.80, .35, .40))
    im = small(im, .62*fade(t, cut.NAME+2.0, 900, 1.2)) if t > cut.NAME else im
    for a_, b_, who, L, top_ in SUBS:
        if a_ <= t+1e-6 < b_: im = subtitle(im, L, who == 'dot', min(1., (t-a_)/.07+.35)*min(1., (b_-t)/.10+.2), top_)
    if t > cut.END-1.0: im = im*np.clip((cut.END-.04-t)/.9, 0, 1)
    return im.clip(0, 255).astype(np.uint8).tobytes()
if __name__ == '__main__':
    F = range(A, B, STEP); big = W >= 1900 and STEP == 1; crf = '15' if big else '19'
    ff = subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',f'24/{STEP}','-i','-','-ss',str(A/24),'-i','out/audio/mix.wav','-map','0:v','-map','1:a','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv,format=yuv420p','-r','24','-c:v','libx264','-preset','slow' if big else 'medium','-crf',crf,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-af','volume=3dB,alimiter=limit=0.86:attack=3:release=70:level=disabled','-c:a','aac','-b:a','320k','-movflags','+faststart','-t',str((B-A)/24),OUT], stdin=subprocess.PIPE)
    with Pool(int(os.environ.get('JOBS', 8))) as p:
        for b in p.imap(one, F, chunksize=2): ff.stdin.write(b)
    ff.stdin.close(); ff.wait(); print('wrote', OUT)
