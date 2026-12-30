import json, os, functools, numpy as np, scipy.signal as sg, soundfile as sf
SR = 48000; rng = np.random.default_rng(7)
db = lambda x: 10**(x/20)
hz = lambda m: 440*2**((m-69)/12)
def ease(n, a, r):
    e = np.ones(n); a, r = min(int(a*SR), n), min(int(r*SR), n)
    if a: e[:a] *= np.sin(np.linspace(0, np.pi/2, a))**2
    if r: e[-r:] *= np.cos(np.linspace(0, np.pi/2, r))**2
    return e
@functools.lru_cache(512)
def raw(file): x, sr = sf.read(f'{BANK}/bank/{file}', dtype='float32'); return x.mean(1) if x.ndim > 1 else x
def shift(x, semis):
    r = 2**(semis/12); i = np.arange(0, len(x)-1.001, r); k = i.astype(int); f = (i-k).astype(np.float32); return x[k]*(1-f)+x[k+1]*f
def note(inst, m, dur, vel=.8, rel=.5, atk=0., layer=None):
    c = B[inst]; v = [s for s in c if layer is None or s['vel'] == layer] or c; s = min(v, key=lambda s: (abs(s['note']-m), rng.random())); x = shift(raw(s['file']), m-s['note']-s.get('cents', 0)/100); n = int((dur+rel)*SR)
    if len(x) < n and inst in ('vn','va','vc','cb','hn','fl','cl','ob','vc_tr','vn_tr'):       # carry a bowed note on by cross-fading its middle
        a, b = int(len(x)*.38), int(len(x)*.80); seg = x[a:b]; f = int(.35*SR); f = min(f, len(seg)//3); out = x[:b].copy()
        while len(out) < n: w = np.linspace(0, 1, f); out[-f:] = out[-f:]*np.cos(w*np.pi/2)+seg[:f]*np.sin(w*np.pi/2); out = np.concatenate([out, seg[f:]])
        x = out
    x = x[:n]; return x*ease(len(x), atk, rel if len(x) == n else .05)*vel*s.get('gain', 1.)/max(.03, s['body'])*.16
def filt(x, kind, f, order=2): return sg.sosfilt(sg.butter(order, np.array(f)/(SR/2), kind, output='sos'), x, axis=0)
def lp(x, f, o=2): return filt(x, 'low', f, o)
def hp(x, f, o=2): return filt(x, 'high', f, o)
def bp(x, a, b, o=2): return filt(x, 'band', [a, b], o)
def saw(f, n, ph=0.):
    t = (ph+np.cumsum(np.full(n, f/SR) if np.isscalar(f) else f/SR)) % 1; d = (f if np.isscalar(f) else f.mean())/SR; y = 2*t-1; a = t < d; y[a] -= -(t[a]/d-1)**2; b = t > 1-d; y[b] -= ((t[b]-1)/d+1)**2; return y
def pad(notes, dur, cut=900, atk=1.6, rel=2.2, vel=.5, width=.8):
    n = int((dur+rel)*SR); L, R = np.zeros(n), np.zeros(n); t = np.arange(n)/SR
    for m in notes:
        for k in range(5): d = (k-2)*.055; w = saw(hz(m+d), n, rng.random())*(.8+.2*np.sin(2*np.pi*(.11+.05*k)*t+k)); p = .5+width*.5*(k-2)/2; L += w*np.cos(p*np.pi/2); R += w*np.sin(p*np.pi/2)
    x = lp(np.stack([L, R], 1), cut, 3)*.06*vel/np.sqrt(len(notes)); return x*ease(n, atk, rel)[:,None]
def ping(m, dur=1.6, vel=.5, part=((1,1,1.),(2.756,.22,.45),(5.40,.06,.22)), atk=.004):
    n = int(dur*SR); t = np.arange(n)/SR; x = sum(a*np.sin(2*np.pi*hz(m)*r*t)*np.exp(-t/(dur*.28*q)) for r, a, q in part); return x*np.minimum(1, t/atk)*vel*ease(n, 0, .1)
def sub(m, dur, vel=.6, atk=.03, rel=.6, drop=0.):
    n = int((dur+rel)*SR); t = np.arange(n)/SR; f = hz(m)*(1+drop*np.exp(-t*18)); return (np.sin(2*np.pi*np.cumsum(f)/SR)+.12*np.sin(4*np.pi*np.cumsum(f)/SR))*ease(n, atk, rel)*vel
def noise(d): return rng.standard_normal(int(d*SR))
class Bus:
    def __init__(s, dur): s.x = np.zeros((int(dur*SR), 2))
    def add(s, y, t, g=1., pan=0.):
        y = np.asarray(y)
        if y.ndim == 1: a = (pan+1)*np.pi/4; y = np.stack([y*np.cos(a), y*np.sin(a)], 1)*1.2
        i = int(t*SR); j = max(0, -i); i = max(0, i); n = min(len(y)-j, len(s.x)-i)
        if n > 0: s.x[i:i+n] += y[j:j+n]*g
def ir(rt=2.8, pre=.018, bright=5200, dark=160, seed=1):
    r = np.random.default_rng(seed); n = int(rt*1.25*SR); t = np.arange(n)/SR; out = []
    for c in range(2): a = r.standard_normal(n); hi = lp(a, bright)*np.exp(-6.9*t/(rt*.55)); lo = lp(a, 900)*np.exp(-6.9*t/rt)*1.6; y = hp(hi+lo, dark); y[:int(.012*SR)] *= np.linspace(0, 1, int(.012*SR)); out.append(np.r_[np.zeros(int(pre*SR)), y])
    h = np.stack(out, 1); return h/np.sqrt((h**2).sum(0).mean())
def verb(x, h): return np.stack([sg.fftconvolve(x[:,c], h[:,c])[:len(x)] for c in (0, 1)], 1)
