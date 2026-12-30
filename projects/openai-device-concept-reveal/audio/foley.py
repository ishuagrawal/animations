"""Sounds of real things, made from how they vibrate. All mono unless noted."""
from band import *
def modal(F, D, A, dur, hit=.0008, noise_=.0, nf=(1500, 6000), seed=0):
    n = int(dur*SR); t = np.arange(n)/SR; r = np.random.default_rng(seed); x = sum(a*np.sin(2*np.pi*f*t+r.uniform(0, 6))*np.exp(-t/d) for f, d, a in zip(F, D, A)); x = x*np.minimum(1, t/hit)
    if noise_: x = x+bp(r.standard_normal(n), *nf)*np.exp(-t*260)*noise_
    return x*ease(n, 0, .02)
def wood(v=.5, f=1., dead=1.): return modal(np.array([128, 214, 352, 521, 790])*f, np.array([.05, .038, .026, .018, .012])/dead, (1, .7, .5, .3, .2), .30, .001, .5, (700, 3800), rs.integers(99))*v*.30
def thud(v=.6): n = int(.28*SR); t = np.arange(n)/SR; return (np.sin(2*np.pi*(58+40*np.exp(-t*50))*t)*np.exp(-t*17)+.35*lp(rs.standard_normal(n), 900)*np.exp(-t*45))*ease(n, .001, .04)*v*.42
def tin(v=.5, f=1.): return modal(np.array([412, 655, 1080, 1540, 2380, 3300])*f, (.10, .08, .07, .05, .04, .03), (.8, .7, .6, .5, .3, .2), .45, .0008, .4, (1500, 7000), rs.integers(99))*v*.16
def steel(v=.5, f=1., ring=1.): return modal(np.array([623, 1187, 1911, 2794, 3905, 5210, 6740])*f, np.array([.50, .42, .34, .26, .2, .14, .1])*ring, (.7, .9, .8, .6, .5, .35, .2), 1.3*ring+.1, .0005, .5, (2500, 9000), rs.integers(99))*v*.10
def ting(v=.5, f=1.): return modal(np.array([3120, 5480, 8240, 11300])*f, (.075, .05, .035, .02), (1, .7, .4, .2), .30, .0003, .3, (4000, 12000), rs.integers(99))*v*.13
def glass(m, d=2.6, v=.5): return ping(m, d, v, ((1, 1, 1.), (2.32, .30, .6), (4.25, .14, .35), (6.63, .06, .2)), .002)
def swish(d, a, b, v=.3, shape=1.): n = int(d*SR); u = np.linspace(0, 1, n); x = rs.standard_normal(n); y = bp(x, a*.6, a*1.7)*(1-u)+bp(x, b*.6, min(b*1.7, 20000))*u; return y*np.sin(np.pi*u**shape)**1.6*v
def flap(v=.5): n = int(.30*SR); t = np.arange(n)/SR; return sum(np.r_[np.zeros(int(q*SR)), lp(rs.standard_normal(n), 2600)*np.exp(-t*70)][:n]*g for q, g in ((0, 1), (.045, .5), (.10, .3)))*v*.35
def paper(v=.5, d=.22): n = int(d*SR); u = np.linspace(0, 1, n); k = np.interp(np.arange(n), np.sort(rs.integers(0, n, 60)), rs.random(60)**3); return hp(rs.standard_normal(n), 1800)*k*np.sin(np.pi*u**.5)**1.2*v*.55
def step(v=.5, bare=False): n = int(.22*SR); t = np.arange(n)/SR; return (np.sin(2*np.pi*(72+30*np.exp(-t*60))*t)*np.exp(-t*26)*(1 if not bare else .5)+bp(rs.standard_normal(n), 300, 1700 if not bare else 900)*np.exp(-t*52)*.5)*ease(n, .002, .05)*v*.34
def tick(f0=3200, d=.05, v=.1): n = int(d*SR); t = np.arange(n)/SR; return (np.sin(2*np.pi*f0*t)*np.exp(-t*160)+.6*np.sin(2*np.pi*f0*1.83*t)*np.exp(-t*240)+.5*rs.standard_normal(n)*np.exp(-t*500))*v
def iris(d=.14, v=.5, n_=7, close=True):
    n = int((d+.12)*SR); x = np.zeros(n)
    for i in range(n_): k = int(d*SR*((i+.5)/n_)**(1.3 if close else .7)); y = tick(3900+300*i, .04, .10); x[k:k+len(y)] += y[:n-k]
    y = tick(1900, .07, .34); k = int(d*SR) if close else 0; x[k:k+len(y)] += y[:n-k]; s = bp(rs.standard_normal(n), 3500, 9500)*np.exp(-((np.arange(n)/SR-d/2)/(d/2.6))**2)*.05; return (x+s)*v
def servo(d, v=.5, f=96, g=34): n = int(d*SR); u = np.linspace(0, 1, n); s = np.sin(np.pi*u)**1.2; ph = 2*np.pi*np.cumsum(f+g*s)/SR; return ((np.sin(ph)+.45*np.sin(2*ph)+.22*np.sin(5*ph))*.05+bp(rs.standard_normal(n), 900, 3800)*.02)*s*v
def scoop(v=.6): x = thud(v*.9); n = int(.30*SR); t = np.arange(n)/SR; y = lp(hp(rs.standard_normal(n), 500), 5200)*np.exp(-t*16)*np.minimum(1, t/.012)*.10*v; z = steel(v*.22, .55, .25); m = max(len(x), n, len(z)); o = np.zeros(m); o[:len(x)] += x; o[:n] += y; o[:len(z)] += z; return o
def marks(x, lo=110, hi=420):
    """pitch of a voice every 10 ms, 0 where there is none"""
    h = int(.01*SR); w = int(.04*SR); y = lp(x, 1200); F = []
    for i in range(0, len(y)-w, h):
        s = y[i:i+w]*np.hanning(w); e = np.sqrt(np.mean(s**2)); r = sg.fftconvolve(s, s[::-1])[w-1:]; a, b = int(SR/hi), int(SR/lo); k = a+int(np.argmax(r[a:b])); F.append(SR/k if e > .006 and r[k] > .35*r[0] else 0)
    return np.array(F)
