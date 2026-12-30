"""The printed music on the piano desk, engraved by our own code: Pachelbel's Canon in D, easy piano, two facing pages.
LAYOUT is pure arithmetic (centimetres on the page, from its top left corner) and runs in Blender too, so the set knows where every printed note is; DRAW paints it with PIL inside picture()."""
PW, PH = 14.85, 19.8                                          # one page
LAYOUT = r'''
PW, PH = 14.85, 19.8; SP = .158                               # page and staff space, cm
def deg(p): return int(p[-1])*7+'CDEFGAB'.index(p[0])          # diatonic height of a printed pitch; the key signature carries the sharps
STAFF = dict(t=30, b=18)                                      # what stands on the bottom line: E4, G2
def N(s):
    """'F5/4 E5/4 D5+F5/4 D5/3.' -> [(eighths, [pitches])]"""
    out = []
    for w in s.split(): p, d = w.split('/'); out.append((float(d), p.split('+')))
    return out
ARP = dict(D='D2 A2 D3 F3', A='A2 E3 A3 C4', B='B2 F3 B3 D4', F='F2 C3 F3 A3', G='G2 D3 G3 B3')
def lh(a, b): return N(' '.join(x+'/1' for x in (ARP[a]+' '+ARP[b]).split()))
CH = [('D', 'A'), ('B', 'F'), ('G', 'D'), ('G', 'A')]; E8 = lambda s: N(' '.join(x+'/1' for x in s.split()))
def S16(s): return N(' '.join(x[1:]+'/1' if x[0] == '-' else x+'/.5' for x in s.split()))
MUSIC = {0: [
  dict(bar=1, rh=['F5/4 E5/4', 'D5/4 C5/4', 'B4/4 A4/4', 'B4/4 C5/4'], ch=CH, slur=[(0, 0, 1, 1), (2, 0, 3, 1)], dyn=[('mp', 0, 0)]),
  dict(bar=5, rh=['D5+F5/4 C5+E5/4', 'B4+D5/4 A4+C5/4', 'G4+B4/4 F4+A4/4', 'G4+B4/4 A4+C5/4'], ch=CH, slur=[(0, 0, 1, 1), (2, 0, 3, 1)], dyn=[]),
  dict(bar=9, rh=['D4/2 F4/2 A4/2 G4/2', 'F4/2 D4/2 F4/2 E4/2', 'D4/2 B3/2 D4/2 A4/2', 'G4/2 B4/2 A4/2 G4/2'], ch=CH, slur=[], dyn=[('p', 0, 0)], hair=[(2, .3, 3, .75, 1)]),
  dict(bar=13, rh=['F4/2 D4/2 E4/2 C5/2', 'D5/2 F5/2 A5/2 A4/2', 'B4/2 G4/2 A4/2 F4/2', 'D4/2 D5/2 D5/3 C5/1'], ch=CH, slur=[], dyn=[('mf', 0, 0)])], 1: [
  dict(bar=17, rh=['D5 C5 D5 D4 C4 A4 E4 F4', 'D4 D5 C5 B4 C5 F5 A5 B5', 'G5 F5 E5 G5 F5 E5 D5 C5', 'B4 A4 G4 F4 E4 G4 F4 E4'], ch=CH, e8=True, slur=[], dyn=[('mf', 0, 0)]),
  dict(bar=21, rh=['D4 E4 F4 G4 A4 E4 A4 G4', 'F4 B4 A4 G4 A4 G4 F4 E4', 'D4 B3 B4 C5 D5 C5 B4 A4', 'G4 F4 E4 B4 A4 B4 A4 G4'], ch=CH, e8=True, slur=[], dyn=[], hair=[(2, .2, 3, .8, 1)]),
  dict(bar=25, rh=['-A5 F5 G5 -A5 F5 G5 A5 A4 B4 C5 D5 E5 F5 G5', '-F5 D5 E5 -F5 F4 G4 A4 B4 A4 G4 A4 F4 G4 A4'], ch=CH[:2], s16=True, slur=[], dyn=[('f', 0, 0)]),
  dict(bar=27, rh=['-G4 B4 A4 -G4 F4 E4 F4 E4 D4 E4 F4 G4 A4 B4', '-G4 B4 A4 -B4 C5 D5 A4 B4 C5 D5 E5 F5 G5 A5'], ch=CH[2:], s16=True, slur=[], dyn=[]),
  dict(bar=29, rh=['F5/4 E5/4', 'D5/4 C5/4', 'B4/4 C5/4', 'F4+A4+D5/8'], ch=[('D', 'A'), ('B', 'F'), ('G', 'A'), None], slur=[(0, 0, 1, 1), (2, 0, 3, 0)], dyn=[('p', 0, 0)], last=True)]}
def layout(page):
    """[system]: y (top line of the upper staff), yb (of the lower), x0, x1, bars [(xa, xb)], notes [dict(st, x, eighths, deg, t, bar)]"""
    out = []; M = MUSIC[page]; y0, pitch = ((4.05, 3.94) if page == 0 else (1.75, 3.62)); xl, xr = ((1.35, PW-.95) if page == 0 else (1.35, PW-1.05)); gap = 7.4*SP if page == 0 else 6.9*SP
    for i, m in enumerate(M):
        first = page == 0 and i == 0; x0 = xl+(.45 if first else 0.); y = y0+i*pitch; head = (3.5+2.5+(2.75 if first else 0.)+.9)*SP; n = len(m['rh']); bars = []; W = []
        for b in range(n):
            R = E8(m['rh'][b]) if m.get('e8') else S16(m['rh'][b]) if m.get('s16') else N(m['rh'][b]); L = lh(*m['ch'][b]) if m['ch'][b] else N('D2+A2/8'); T = set(); ev = []
            for st, q in (('t', R), ('b', L)):
                t = 0.
                for d, p in q: ev.append((st, t, d, p)); T.add(t); t += d
            T = sorted(T)+[8.]; w = [((T[k+1]-T[k])**.62)*(1. if T[k+1]-T[k] < 4 else .55) for k in range(len(T)-1)]; bars.append((ev, T, w)); W.append(sum(w))
        lead, tail = 1.25*SP, .35*SP; free = (xr-x0-head)-n*(lead+tail); u = free/sum(W); x = x0+head; S = dict(y=y, yb=y+4*SP+gap, x0=x0, x1=xr, bars=[], notes=[], first=first, m=m)
        for b, (ev, T, w) in enumerate(bars):
            xa = x-(.55*SP if b == 0 else 0); X = {}; q = x+(lead if b else .55*SP)
            for k, t in enumerate(T[:-1]): X[t] = q; q += w[k]*u*(1. if b else 1.+.7*SP/(u*W[0]))
            for st, t, d, p in ev: S['notes'].append(dict(st=st, x=X[t], d=d, deg=sorted(deg(z) for z in p), t=t, bar=b))
            x = x+lead+tail+W[b]*u; S['bars'].append((xa, x))
        S['bars'][-1] = (S['bars'][-1][0], xr); out.append(S)
    return out
def ny(S, st, d): return (S['y'] if st == 't' else S['yb'])+4*SP-(d-STAFF[st])*SP/2
def melody(k):
    """(page, x, y) of melody note k, counted from 0, in centimetres on its page"""
    q = 0
    for pg in (0, 1):
        for S in layout(pg):
            for n in S['notes']:
                if n['st'] == 't':
                    if q == k: return pg, n['x'], ny(S, 't', n['deg'][-1])
                    q += 1
    raise IndexError(k)
'''
DRAW = r'''
import math, cv2; from PIL import ImageFont
F = '/System/Library/Fonts/'; Q = 2; K = W*Q/PW; big = Image.new('L', (W*Q, H*Q), 0); B = ImageDraw.Draw(big)                       # ink, 255 = black
def ft(name, cm, idx=0): return ImageFont.truetype(F+name, int(cm*K), index=idx)
def poly(P, d=None, v=255): (d or B).polygon([(float(x*K), float(y*K)) for x, y in P], fill=v)
def hline(x0, x1, y, w): poly([(x0, y-w/2), (x1, y-w/2), (x1, y+w/2), (x0, y+w/2)])
def vline(x, y0, y1, w): poly([(x-w/2, y0), (x+w/2, y0), (x+w/2, y1), (x-w/2, y1)])
def ell(cx, cy, a, b, rot, n=72, v=255):
    t = np.linspace(0, 2*np.pi, n, endpoint=False); c, s = math.cos(rot), math.sin(rot); X, Y = a*np.cos(t), b*np.sin(t); poly(np.stack([cx+X*c-Y*s, cy+X*s+Y*c], -1), v=v)
def bez(p0, p1, p2, p3, n=60): t = np.linspace(0, 1, n)[:, None]; p0, p1, p2, p3 = (np.asarray(p, float) for p in (p0, p1, p2, p3)); return (1-t)**3*p0+3*t*(1-t)**2*p1+3*t*t*(1-t)*p2+t**3*p3
def glyph(ch, cm, frac, x, y, name='Apple Symbols.ttf'):
    """puts the symbol with its left edge at x and the fraction frac of its height on y"""
    f = ft(name, cm); a, t, c, b = B.textbbox((0, 0), ch, font=f, anchor='ls'); B.text((x*K-a, y*K-(t+(b-t)*frac)), ch, font=f, fill=255, anchor='ls'); return (c-a)/K
def head(x, y, d):
    r = -math.radians(24)
    if d >= 8: ell(x, y, .84*SP, .50*SP, 0); ell(x, y, .40*SP, .37*SP, math.radians(-58), v=0); return .84*SP
    if d >= 4: ell(x, y, .70*SP, .455*SP, r); ell(x, y, .60*SP, .225*SP, -math.radians(33), v=0); return .62*SP
    ell(x, y, .665*SP, .44*SP, r); return .60*SP
def sharp(x, y): return glyph(chr(0x266f), SP*700/187, .502, x, y)
def slur(p0, p1, h):
    p0, p1 = np.array(p0), np.array(p1); d = p1-p0; a, b = p0+d*.22+[0, h], p0+d*.78+[0, h]; t = .20*SP*np.sign(h); C = bez(p0, a, b, p1); E = bez(p0, a+[0, t], b+[0, t], p1); w = .035*SP; poly(np.vstack([C+[0, w], (E-[0, w*np.sign(-h)])[::-1]]))
def brace(x, y0, y1):
    m, h = (y0+y1)/2, (y1-y0)/2
    for s in (-1, 1):
        c = np.vstack([bez((x-1.55*SP, m), (x-.55*SP, m+s*.05*h), (x-1.12*SP, m+s*.22*h), (x-1.02*SP, m+s*.42*h)), bez((x-1.02*SP, m+s*.42*h), (x-.94*SP, m+s*.66*h), (x-1.10*SP, m+s*.88*h), (x-.28*SP, m+s*h))[1:]]); n = len(c); q = np.linspace(0, 1, n); w = SP*(.035+.23*np.sin(np.pi*np.clip(q, 0, 1))**1.4); T = np.gradient(c, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; Nn = np.stack([-T[:, 1], T[:, 0]], -1); poly(np.vstack([c+Nn*w[:, None], (c-Nn*w[:, None])[::-1]]))
def flag(x, y, up):
    s = 1 if up else -1; c = bez((x, y), (x+.15*SP, y+s*1.0*SP), (x+1.35*SP, y+s*1.35*SP), (x+.86*SP, y+s*2.9*SP)); e = bez((x, y+s*.75*SP), (x+.25*SP, y+s*1.35*SP), (x+1.05*SP, y+s*1.75*SP), (x+.86*SP, y+s*2.9*SP)); poly(np.vstack([c, e[::-1]]))
def four(x, y):
    """an engraved time-signature 4, two staff spaces high: a blade that swells towards the top, a hairline bar, a heavy stem, a small foot. x = left end, y = bottom"""
    P = lambda L: [(x+a*SP, y-b*SP) for a, b in L]
    poly(np.vstack([bez(*P([(.58, 1.99), (.60, 1.50), (.36, 1.00), (.00, .60)])), bez(*P([(.13, .60), (.56, 1.02), (.90, 1.50), (1.00, 1.99)])), P([(.79, 1.955)])]))
    poly(P([(.0, .62), (1.72, .62), (1.72, .47), (.0, .47)])); poly(P([(.90, 1.02), (1.32, 1.42), (1.32, .10), (.90, .10)]))
    poly(np.vstack([P([(.56, .0), (.56, .075)]), bez(*P([(.56, .075), (.76, .10), (.88, .13), (.90, .26)])), bez(*P([(1.32, .26), (1.34, .13), (1.46, .10), (1.66, .075)])), P([(1.66, .0)])]))
def ledgers(S, st, x, dg, w):
    b = STAFF[st]
    for l in range(b-2, min(dg)-1, -2): hline(x-w-.36*SP, x+w+.36*SP, ny(S, st, l), .15*SP)
    for l in range(b+10, max(dg)+1, 2): hline(x-w-.36*SP, x+w+.36*SP, ny(S, st, l), .15*SP)
def voice(S, st):
    M = [n for n in S['notes'] if n['st'] == st]; mid = STAFF[st]+4; G = {}; b0 = STAFF[st]
    for n in M:
        n['w'] = head(n['x'], ny(S, st, n['deg'][0]), n['d']); [head(n['x'], ny(S, st, g), n['d']) for g in n['deg'][1:]]; ledgers(S, st, n['x'], n['deg'], n['w'])
        if n['d'] == 3: g = n['deg'][-1]; ell(n['x']+1.25*SP, ny(S, st, g+((g-b0) % 2 == 0)), .20*SP, .20*SP, 0)
        if n['d'] >= 8: continue
        k = (n['bar'], int(n['t']//4) if S['m'].get('s16') is None or st == 'b' else 10+int(n['t']//2)) if n['d'] <= 1 else ('x', id(n)); G.setdefault(k, []).append(n)
    for k, g in G.items():
        lo, hi = min(n['deg'][0] for n in g), max(n['deg'][-1] for n in g); up = (mid-lo) > (hi-mid); s = -1 if up else 1; sx = lambda n: n['x']+(n['w']-.055*SP if up else -n['w']+.055*SP); base = lambda n: ny(S, st, n['deg'][0] if up else n['deg'][-1])-s*(-.16)*SP*1.; far = lambda n: ny(S, st, n['deg'][-1] if up else n['deg'][0])
        if len(g) == 1:
            n = g[0]; e = far(n)+s*3.5*SP; m_ = ny(S, st, mid); e = min(e, m_) if up else max(e, m_); vline(sx(n), min(base(n), e), max(base(n), e), .125*SP)
            if n['d'] <= 1: flag(sx(n)-.06*SP, e, up)
            continue
        xa, xb = sx(g[0]), sx(g[-1]); rise = max(-1.15*SP, min(1.15*SP, (far(g[-1])-far(g[0]))*.42)); two = any(n['d'] < 1 for n in g); need = (3.35 if two else 2.9)*SP; ln = lambda x, c: c+(x-xa)/(xb-xa)*rise
        c = (min if up else max)(far(n)+s*need-(ln(sx(n), 0)) for n in g); outer = (min if up else max)(c, far(g[0])+s*3.2*SP if up else far(g[0])+s*3.2*SP); c = outer
        for n in g: x = sx(n); vline(x, min(base(n), ln(x, c)), max(base(n), ln(x, c)), .125*SP)
        def beam(x0, x1, off): th = .5*SP; a, b = ln(x0, c)+off, ln(x1, c)+off; q = -s*th; poly([(x0-.062*SP, a), (x1+.062*SP, b), (x1+.062*SP, b+q), (x0-.062*SP, a+q)])
        beam(xa, xb, 0.)
        if two:
            i = 0
            while i < len(g):
                if g[i]['d'] < 1:
                    j = i
                    while j+1 < len(g) and g[j+1]['d'] < 1: j += 1
                    beam(sx(g[i]), sx(g[j]), -s*.76*SP); i = j+1
                else: i += 1
def system(S):
    y, yb = S['y'], S['yb']; last = S['m'].get('last')
    for a in (y, yb):
        for i in range(5): hline(S['x0'], S['x1'], a+i*SP, .105*SP)
    vline(S['x0'], y-.05*SP, yb+4*SP+.05*SP, .14*SP); brace(S['x0'], y, yb+4*SP)
    for i, (xa, xb) in enumerate(S['bars']):
        e = i == len(S['bars'])-1
        if last and e: vline(xb-.25*SP, y, yb+4*SP, .5*SP); vline(xb-.95*SP, y, yb+4*SP, .16*SP)
        else: vline(xb-.08*SP*e, y-.05*SP, yb+4*SP+.05*SP, .16*SP)
    x = S['x0']+.62*SP; glyph(chr(0x1d11e), SP*700/76, .628, x, y+3*SP); glyph(chr(0x1d122), SP*700/134, .318, x+.05*SP, yb+SP); x += 3.35*SP
    for a, st in ((y, 't'), (yb, 'b')):
        for i, g in enumerate((38, 35) if st == 't' else (24, 21)): sharp(x+i*1.12*SP, ny(S, st, g))                                # F sharp, then C sharp
    if S['first']:
        [four(x+3.12*SP, a+(q+2)*SP) for a in (y, yb) for q in (0, 2)]
    voice(S, 't'); voice(S, 'b'); nt = [n for n in S['notes'] if n['st'] == 't']; at = lambda b, i: [n for n in nt if n['bar'] == b][i]
    mid = STAFF['t']+4; upst = lambda n: (mid-n['deg'][0]) > (n['deg'][-1]-mid) and n['d'] < 8; top = lambda n: min((min(ny(S, 't', n['deg'][-1])-3.5*SP, ny(S, 't', mid)) if upst(n) else ny(S, 't', n['deg'][-1]))-(.55 if upst(n) else 1.12)*SP, y-.62*SP); px = lambda n, e: n['x']+(.55*SP if upst(n) else e*.12*SP)
    for b0, i0, b1, i1 in S['m'].get('slur', []):
        a, b = at(b0, i0), at(b1, i1); p0, p1 = (px(a, 1), top(a)), (px(b, -1), top(b)); inn = [n for n in nt if a['x'] < n['x'] < b['x']]; h = 1.35*SP
        while h < 6*SP:
            C = bez(p0, (p0[0]+(p1[0]-p0[0])*.22, p0[1]+(p1[1]-p0[1])*.22-h), (p0[0]+(p1[0]-p0[0])*.78, p0[1]+(p1[1]-p0[1])*.78-h), p1)
            if all(np.interp(px(n, 0), C[:, 0], C[:, 1]) < top(n)+.10*SP for n in inn): break
            h += .1*SP
        slur(p0, p1, -h)
    for d, b, i in S['m'].get('dyn', []): f = ft('Supplemental/Baskerville.ttc', 2.35*SP, 2); B.text(((at(b, i)['x']-.8*SP)*K, (y+4*SP+(yb-y-4*SP)*.60)*K), d, font=ft('Supplemental/Times New Roman Bold Italic.ttf', 2.3*SP), fill=255, anchor='ls')
    for b0, u0, b1, u1, op in S['m'].get('hair', []):
        xa = S['bars'][b0][0]+(S['bars'][b0][1]-S['bars'][b0][0])*u0; xb = S['bars'][b1][0]+(S['bars'][b1][1]-S['bars'][b1][0])*u1; yy = y+4*SP+(yb-y-4*SP)*.50; w = .06*SP
        for s in (-1, 1): poly([(xa, yy-w), (xb, yy+s*.62*SP-w), (xb, yy+s*.62*SP+w), (xa, yy+w)])
    if S['m']['bar'] > 1: B.text(((S['x0']-.05*SP)*K, (y-1.5*SP)*K), str(S['m']['bar']), font=ft('Supplemental/Times New Roman Italic.ttf', 1.75*SP), fill=255, anchor='ls')
LS = layout(PAGE); [system(S) for S in LS]
bask, tnr = 'Supplemental/Baskerville.ttc', 'Supplemental/Times New Roman'
if PAGE == 0:
    B.text((PW/2*K, 1.92*K), 'Canon in D', font=ft(bask, .98), fill=255, anchor='ms'); B.text((LS[0]['x1']*K, 2.72*K), 'J. Pachelbel', font=ft(bask, .37), fill=255, anchor='rs'); B.text((LS[0]['x1']*K, 3.02*K), '(1653\u20131706)', font=ft(bask, .24), fill=255, anchor='rs')
    B.text((PW/2*K, 2.42*K), 'for easy piano', font=ft(bask, .33, 2), fill=255, anchor='ms'); B.text(((LS[0]['x0']+.02)*K, 3.38*K), 'Andante', font=ft(tnr+' Bold.ttf', .37), fill=255, anchor='ls'); f = ft(tnr+' Italic.ttf', .30); B.text(((LS[0]['notes'][0]['x']+.50)*K, (LS[0]['y']+4*SP+(LS[0]['yb']-LS[0]['y']-4*SP)*.60)*K), 'legato', font=f, fill=255, anchor='ls')
else: n = [q for q in LS[-1]['notes'] if q['st'] == 't' and q['bar'] == 2][0]; B.text((n['x']*K, (LS[-1]['y']+4*SP+.40)*K), 'rit.', font=ft(tnr+' Italic.ttf', .31), fill=255, anchor='ls')
B.text(((.95 if PAGE == 0 else PW-.95)*K, (PH-.62)*K), str(PAGE+2), font=ft(bask, .30), fill=255, anchor='ls' if PAGE == 0 else 'rs')
ink = np.asarray(big.resize((W, H), Image.BOX), np.float32)/255; g = np.random.default_rng(5)
def fbm(s, seed, o=4):
    q = np.random.default_rng(seed); a = np.zeros((H, W), np.float32); t = 0
    for i in range(o): k = max(1.01, s/2**i); n = q.random((int(H/k)+4, int(W/k)+4)).astype(np.float32); a += .55**i*cv2.resize(n, (int(n.shape[1]*k), int(n.shape[0]*k)), interpolation=cv2.INTER_CUBIC)[:H, :W]; t += .55**i
    return a/t
ink *= 1-.045*np.clip(fbm(40, 2)*2-.9, 0, 1)                    # printing ink never lies quite even
page = np.ones((H, W, 3), np.float32)*np.array([1., .995, .98], np.float32); black = np.array([.066, .060, .062], np.float32); page = page*(1-ink[..., None])+black*ink[..., None]
if PAGE == 0:                                                  # the learner's pencil: once round and a little further, pressed harder where the hand pulls down
    _, cx, cy = melody(3); n = 420; u = np.linspace(0, 1, n); t = np.radians(-118+(292+118)*u+7*np.sin(u*9)); R = 1+.055*np.sin(t*1.7+.4)+.030*np.sin(t*3.1+2.)+.17*(u-.45)+.05*np.clip((u-.86)/.14, 0, 1)**2; P = np.stack([cx+.015+.300*R*np.cos(t)+.030*np.sin(t), cy+.030+.258*R*np.sin(t)-.045*np.cos(t)], -1)*(W/PW); L = np.zeros((H, W), np.float32)
    q_ = np.random.default_rng(31); sh = np.interp(u, np.linspace(0, 1, 34), q_.normal(0, 1, 34)); down = np.clip(np.gradient(P[:, 1])/np.hypot(*np.gradient(P, axis=0).T), -1, 1); pr = .64+.24*down+.06*sh; pr *= np.clip(u/.035, .35, 1)*np.clip((1-u)/.13, .06, 1)
    for a, b, q in zip(P[:-1], P[1:], pr): cv2.line(L, tuple(int(c*16) for c in a), tuple(int(c*16) for c in b), float(np.clip(q, .05, 1)), max(2, int(round(W/PW*(.0100+.0140*q)))), cv2.LINE_AA, 4)
    L = cv2.GaussianBlur(L, (0, 0), .9*W/3600); grain = np.clip(fbm(4.5*W/3600, 9, 3)*3.2-1.05, 0, 1); a = np.clip(L*(.74+.95*grain), 0, .86)[..., None]; page = page*(1-a)+np.array([.235, .237, .250], np.float32)*a
im = Image.fromarray((np.clip(page, 0, 1)*255).astype(np.uint8))
'''
def code(page): return f'PAGE = {page}\n'+LAYOUT+DRAW
