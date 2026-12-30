"""Set E: Nora's dresser. Scenes 09 (dusk), 12 (night), 13 (fight), 18 (gotit).   from set_dresser import Dresser; S = Dresser('dusk')
States: 'dusk' | 'night' | 'fight' | 'gotit'.  A state may carry a time for stills: 'dusk+.12' = cards .12 s after the drop, 'night+.55' = ring 55 % drawn, 'fight+.10' = ties .10 s after the thud, 'night+n.10' = the note .10 s after a shout, 'dusk+r.40' = ring 40 % drawn at dusk.
SAFE AZIMUTHS (elevation 24 to 36): -78 to -112 for scenes 09, 12 and 18; -60 to -122 for the whip in 13 (at 27 cm). It also holds as a wide shot, view 'wide'. The lamp stands at (21.5, -8): a camera beyond -58 would sit under its shade.
Solved first: the mirror. Its plane passes 6.2 cm behind Dot, turned 18 degrees and leaning back 3, so its picture of Dot stands 12.4 cm away, up and to the left; what the lens sees in it is the dresser top, Dot's back and, above that, a bed out of focus. Never move it."""
from base import *
C_ = lambda: bpy.context.scene.collection
YAW, LEAN, OFF = math.radians(18), math.radians(3), 6.2                         # the mirror
MU0, MU1, MH, MT, BEV = -13.6, 13.5, 29., .5, 1.5
LAMP = (21.5, -8.)

# ------------------------------------------------------------------ handwriting: a pen, not a font
HAND = r'''
G={'I':(.10,[[(.05,0),(.04,1)]]),'N':(.62,[[(0,1),(.02,0)],[(.02,0),(.60,1),(.61,-.03)]]),'T':(.70,[[(0,.02),(.70,-.02)],[(.36,0),(.33,1)]]),'E':(.56,[[(.54,-.01),(0,.02),(.01,1),(.57,.97)],[(.02,.50),(.44,.47)]]),
'R':(.60,[[(.02,1),(0,.02)],'c',[(-.06,.03),(.36,-.02),(.54,.22),(.36,.47),(.02,.53)],[(.16,.52),(.60,1.02)]]),'V':(.62,[[(0,0),(.31,1),(.62,-.04)]]),'W':(.92,[[(0,0),(.22,1),(.46,.28),(.67,1),(.92,-.05)]]),'M':(.80,[[(0,1),(.09,0),(.41,.72),(.71,0),(.80,1)]]),
'O':(.66,['c',[(.36,0),(.10,.12),(0,.52),(.14,.92),(.40,.99),(.63,.66),(.60,.24),(.38,.01),(.22,.03)]]),'D':(.62,[[(.03,0),(.02,1)],'c',[(-.07,.01),(.36,.04),(.62,.42),(.44,.88),(-.05,1)]]),'A':(.66,[[(0,1),(.34,0),(.65,1.02)],[(.11,.66),(.56,.62)]]),'Y':(.62,[[(0,0),(.31,.50)],[(.63,-.03),(.31,.50),(.22,1.04)]]),
'G':(.70,['c',[(.62,.15),(.36,0),(.07,.22),(0,.60),(.24,.98),(.54,.92),(.66,.58)],[(.36,.58),(.72,.55)]]),'!':(.14,[[(.08,0),(.05,.66)],[(.035,.95),(.045,.985)]]),'H':(.60,[[(0,0),(.01,1)],[(.58,-.02),(.57,1)],[(0,.52),(.58,.48)]]),'S':(.52,['c',[(.50,.12),(.28,-.01),(.05,.18),(.12,.44),(.40,.56),(.50,.80),(.26,1.),(.0,.88)]]),
'K':(.58,[[(0,0),(.01,1)],[(.54,.02),(.04,.56),(.58,1)]]),'L':(.48,[[(0,0),(.01,.98),(.48,.97)]]),'P':(.54,[[(.02,1),(0,.02)],'c',[(-.05,.03),(.36,-.01),(.52,.24),(.34,.50),(.02,.54)]]),'B':(.56,[[(.02,1),(0,.02)],'c',[(-.04,.02),(.34,0),(.44,.22),(.30,.44),(.04,.48)],'c',[(.04,.48),(.42,.50),(.54,.76),(.36,.98),(-.02,1)]]),
'C':(.58,['c',[(.56,.14),(.32,0),(.05,.24),(0,.60),(.22,.97),(.56,.86)]]),'F':(.52,[[(.52,0),(0,.02),(.01,1)],[(.02,.50),(.40,.47)]]),'U':(.60,['c',[(0,0),(.01,.62),(.14,.95),(.40,.96),(.56,.66),(.60,0)]]),'J':(.42,['c',[(.40,0),(.40,.66),(.28,.97),(.05,.92),(0,.74)]]),'Q':(.66,['c',[(.36,0),(.10,.12),(0,.52),(.14,.92),(.40,.99),(.63,.66),(.60,.24),(.38,.01)],[(.40,.74),(.68,1.08)]]),
"'":(.08,[[(.05,0),(.03,.18)]]),'.':(.06,[[(.02,.96),(.03,.985)]]),',':(.08,[[(.05,.94),(.0,1.14)]]),'-':(.40,[[(0,.54),(.38,.52)]]),'1':(.20,[[(0,.18),(.16,0),(.15,1)]]),'2':(.50,['c',[(.02,.22),(.22,0),(.46,.18),(.36,.50),(.02,.97)],[(.02,.97),(.50,.95)]]),'3':(.46,['c',[(.02,.08),(.30,0),(.42,.22),(.16,.46)],'c',[(.16,.46),(.46,.60),(.38,.94),(0,.94)]]),'4':(.5,[[(.34,0),(0,.62),(.5,.60)],[(.36,.3),(.34,1)]]),
'?':(.44,['c',[(0,.20),(.22,0),(.44,.18),(.36,.42),(.20,.54),(.18,.70)],[(.17,.95),(.18,.985)]]),')':(.2,['c',[(0,-.06),(.18,.3),(.18,.75),(0,1.12)]]),':':(.06,[[(.02,.34),(.03,.36)],[(.02,.88),(.03,.90)]]),' ':(.34,[]),'X':(.56,[[(0,0),(.56,1)],[(.54,0),(0,1)]]),'Z':(.54,[[(0,.02),(.54,0),(0,.98),(.56,.96)]])}
def cat(P,n=14):
    P=np.asarray(P,float); P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(P)-2):
        a,b,c,d=P[i-1:i+3]
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    o.append(P[-2]); return np.array(o)
class Pen:
    """ink laid on the page stroke by stroke: overlaps go darker, edges bleed, the nib is a slanted chisel"""
    def __init__(s,width,ink=(22,20,26),a=.93,ratio=.62,ang=.6,wob=.012,dry=.10,seed=1,ss=2): s.w,s.ink,s.a,s.ratio,s.ang,s.wob,s.dry,s.r,s.ss=width,np.array(ink)/255.,a,ratio,ang,wob,dry,np.random.default_rng(seed),ss; s.T=np.ones((H,W,3),np.float32)
    def stroke(s,P,curve=False,h=100.):
        P=np.asarray(P,float); r=s.r
        if curve: P=cat(P)
        L=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; n=max(4,int(L[-1]/(s.w*.10))); q=np.linspace(0,L[-1],n); X=np.stack([np.interp(q,L,P[:,0]),np.interp(q,L,P[:,1])],-1)
        if not curve and n>12:
            k=max(1,int(s.w*.35/(L[-1]/n))); ker=np.ones(2*k+1)/(2*k+1); Y=np.stack([np.convolve(np.pad(X[:,i],k,'edge'),ker,'valid') for i in (0,1)],-1); Y[0],Y[-1]=X[0],X[-1]; X=Y
        t=np.linspace(0,1,n); w1=sum(r.normal(0,1)*np.sin(t*np.pi*f+r.uniform(0,6))/f for f in (1,2,3,5)); w2=sum(r.normal(0,1)*np.sin(t*np.pi*f+r.uniform(0,6))/f for f in (1,2,3,5)); X=X+np.stack([w1,w2],-1)*s.wob*h*min(1,L[-1]/h)
        pr=1+.10*np.sin(t*np.pi*r.uniform(1,3)+r.uniform(0,6))+.05*np.sin(t*40+r.uniform(0,6)); pr*=np.interp(t,[0,.04,.94,1],[1.05,1,1,.80]); k=s.ss; m=Image.new('L',(W*k,H*k),0); d=ImageDraw.Draw(m); a=np.linspace(0,2*np.pi,18,endpoint=False); c0,s0=np.cos(s.ang),np.sin(s.ang)
        for (x,y),p in zip(X,pr): ex,ey=np.cos(a)*s.w*.5*p,np.sin(a)*s.w*.5*p*s.ratio; d.polygon([((x+u*c0-v*s0)*k,(y+u*s0+v*c0)*k) for u,v in zip(ex,ey)],fill=255)
        m=m.resize((W,H),Image.LANCZOS); g=np.asarray(m.filter(ImageFilter.GaussianBlur(s.w*.035+.5)),np.float32)/255; hz=np.asarray(m.filter(ImageFilter.GaussianBlur(s.w*.16)),np.float32)/255
        nz=np.asarray(Image.fromarray((r.random((H//6+2,W//6+2))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC),np.float32)/255; g=g*(1-s.dry*nz-s.dry*.6*np.clip(hz-.75,0,1)*2); s.T*=1-(g*s.a)[...,None]*(1-s.ink)
    def text(s,txt,x,y,h,slant=.06,gap=.22,jit=.035,rise=0.):
        r=s.r; x0=x
        for ch in txt:
            wd,st=G[ch]; hh=h*(1+r.normal(0,jit)); yy=y+r.normal(0,jit)*h-(x-x0)*rise; ro=r.normal(0,.030); sl=slant+r.normal(0,.03); cur=False
            for q in st:
                if q=='c': cur=True; continue
                P=np.array(q,float); P=np.stack([P[:,0]*hh*r.uniform(.96,1.05),(P[:,1]-1)*hh],-1); P=np.stack([P[:,0]-P[:,1]*sl,P[:,1]],-1); P=P@np.array([[np.cos(ro),np.sin(ro)],[-np.sin(ro),np.cos(ro)]]); s.stroke(P+[x,yy+h],cur,hh); cur=False
            x+=wd*hh+gap*h*(1+r.normal(0,.18))
        return x
    def fit(s,txt,x0,x1,y,gap=.22,**k): h=(x1-x0)/(sum(G[c][0]+gap for c in txt)-gap); s.text(txt,x0,y,h,gap=gap,**k); return h
    def done(s):
        global im; im=Image.fromarray(np.clip(np.asarray(im,np.float32)*s.T,0,255).astype(np.uint8))
'''
NOTE = HAND+r'''
im=Image.fromarray((np.array([253,221,92])*np.ones((H,W,1))).astype(np.uint8)); p=Pen(44,ink=(4,3,9),a=1.,seed=4,dry=.03); p.fit('INTERVIEW',75,1310,350,gap=.225,rise=.022); p.fit('MONDAY',190,1130,640,gap=.22,rise=.02); p.done()
'''
GOT = NOTE+r'''
q=Pen(50,ink=(168,0,14),a=.985,seed=9,ang=.7,wob=.022); q.stroke([(60,490),(520,450),(1345,415)],False,300); q.stroke([(150,785),(700,745),(1190,723)],True,300)
q=q; b=Pen(66,ink=(168,0,14),a=.99,seed=12,ang=.7,wob=.018); b.fit('GOT IT!',130,1200,965,gap=.21,rise=.045,jit=.03); b.stroke([(150,1362),(700,1340),(1230,1302)],True,200); q.done(); b.done()
'''
def CARD(lines, seed): return HAND+f'''
im=Image.new('RGB',(W,H),(255,255,255)); D=ImageDraw.Draw(im); D.line((0,H*.165,W,H*.165),fill=(222,120,120),width=4)
for i in range(1,11): y=H*(.165+.0835*i); D.line((0,y,W,y),fill=(168,196,226),width=3)
p=Pen(13,ink=(20,26,70),a=.94,ratio=.9,wob=.02,dry=.05,seed={seed})
for i,(t,h) in enumerate({lines!r}): p.text(t,90+20*(i%2),H*(.045 if i==0 else .20+.167*(i-1)),h,gap=.24,rise=.004*(i%3-1),jit=.05)
p.done()
'''
SMEAR = r'''
a=np.zeros((H,W),np.float32); Y,X=np.mgrid[0:H,0:W].astype(np.float32); r=np.random.default_rng(6)
def nz(s,seed): q=np.random.default_rng(seed); return np.asarray(Image.fromarray((q.random((max(2,H//s),max(2,W//s)))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC),np.float32)/255
for i in range(9):                                    # wiped with a sleeve: broad arcs
    cx,cy=r.uniform(-.2,1.2)*W,r.uniform(1.2,2.6)*H; R=np.hypot(X-cx,Y-cy); R0=r.uniform(.7,2.2)*H; w=r.uniform(40,150); a+=np.exp(-((R-R0)/w)**2)*(.75+.25*np.sin(R*r.uniform(.08,.2)+9*nz(90,i)))*.26*nz(220,20+i)
for i in range(11):                                   # fingerprints
    cx,cy=r.uniform(.02,.98)*W,r.uniform(.25,.98)*H; th=r.uniform(-.5,.5); u=(X-cx)*np.cos(th)+(Y-cy)*np.sin(th); v=-(X-cx)*np.sin(th)+(Y-cy)*np.cos(th); e=(u/72)**2+(v/104)**2; m=np.clip(1.15-e,0,1)**.5*(e<1.15); rid=.5+.5*np.sin(np.hypot(u*1.2,(v+30)*.8+(u/40)**2*8)*2*np.pi/5.2+4*nz(60,40+i)); a+=m*(.35+.65*rid)*r.uniform(.35,.8)*(.4+.6*nz(40,60+i))
for i in range(420): x,y,q=r.uniform(0,W),r.uniform(0,H),r.uniform(.8,2.4); a[int(max(0,y-q)):int(y+q)+1,int(max(0,x-q)):int(x+q)+1]+=r.uniform(.3,1.)
for i in range(26): x,y,q=r.uniform(0,W),r.uniform(0,H),r.uniform(5,17); R=np.hypot(X-x,Y-y); a+=np.exp(-((R-q)/1.6)**2)*.55+(R<q)*.12
im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).convert('RGB')
'''

# ------------------------------------------------------------------ surfaces of this room
def M_dresser(col=(.245,.310,.275), under=(.60,.54,.43), wood=(.330,.200,.108)):
    """an old dresser somebody painted with a brush, twice: bristle lines, chips down to the first coat and to the wood, scratches, things spilt"""
    m = Mat('dpaint', rough=.4, spec=.5); o = m.coord('Object'); s = sep(m, o); x, y, z = s[0], s[1], s[2]; ad, mu, su = (lambda a, b: m.math('ADD', a, b)), (lambda a, b: m.math('MULTIPLY', a, b)), (lambda a, b: m.math('SUBTRACT', a, b))
    wv = m.noise(o, .10, 3, .55); yy = ad(y, mu(su(wv, .5), 1.6)); lap = m.ramp(m.noise(comb(m, mu(x, .035), mu(y, .20), 0.), 1., 3, .5), [(.47, 0), (.53, 1)]); q1, q2 = m.noise(comb(m, mu(x, .11), mu(yy, 6.5), mu(z, 7.5)), 1., 4, .60), m.noise(m.mapping(o, (.13, 5.4, 5.4), (0, 0, .21)), 1., 4, .62); b1 = ad(mu(q1, su(1., lap)), mu(q2, lap)); b2 = m.noise(comb(m, mu(x, .05), mu(yy, 1.5), mu(z, 1.5)), 1., 3, .6); fine = m.noise(comb(m, mu(x, .5), mu(yy, 26.), mu(z, 26.)), 1., 2, .6)
    pore = m.ramp(m.noise(comb(m, mu(x, .35), mu(y, 15.), 2.), 1., 3, .55), [(.62, 0), (.72, 1)])
    # how near an edge of the top: worn there
    ex = su(52., m.math('ABSOLUTE', x)); ey = m.math('MINIMUM', ad(y, 30.), su(30., y)); ed = m.math('MINIMUM', ex, ey); near = m.ramp(mu(ed, .2), [(0, 1), (.12, .55), (.6, .0)])
    n0 = m.noise(o, .85, 10, .70, .35); n1 = m.noise(o, .13, 3, .5); t = ad(ad(n0, mu(near, .20)), mu(su(n1, .5), .42)); chip = m.ramp(t, [(.688, 0), (.692, 1)]); deep = m.ramp(t, [(.712, 0), (.717, 1)])
    ck = m.n('ShaderNodeTexImage', {'Vector': comb(m, m.math('DIVIDE', ad(x, 20.), 40.), m.math('DIVIDE', ad(y, 16.), 30.), 0.)}, image=picture('chips', 2000, 1500, CHIPS, 'Non-Color'), extension='EXTEND').outputs[0]; ck = ad(ck, mu(su(m.noise(o, 2.6, 9, .70, .8), .5), 1.55)); chip = m.math('MAXIMUM', chip, m.ramp(ck, [(.50, 0), (.515, 1)])); deep = m.math('MAXIMUM', deep, m.ramp(ck, [(.68, 0), (.695, 1)]))
    sc = m.noise(m.mapping(o, (.09, 8, 1), (0, 0, .5)), 1., 2, .5); sc2 = m.noise(m.mapping(o, (.07, 9, 1), (0, 0, -.9)), 1., 2, .5); sc3 = m.noise(m.mapping(o, (.10, 7, 1), (0, 0, 1.9)), 1., 2, .5); scr = m.math('MAXIMUM', m.math('MAXIMUM', m.ramp(sc, [(.725, 0), (.74, 1)]), m.ramp(sc2, [(.73, 0), (.745, 1)])), m.ramp(sc3, [(.735, 0), (.75, 1)])); scr = mu(scr, m.ramp(m.noise(o, .16, 2), [(.42, 0), (.58, 1)]))
    tone = m.noise(o, .045, 4, .6); c = m.mix(mu(tone, .7), col, tuple(q*.80 for q in col)); c = m.mix(mu(lap, .22), c, tuple(q*1.12 for q in col)); c = m.mix(mu(m.ramp(b1, [(.36, 1), (.58, 0)]), .20), c, tuple(q*.62 for q in col)); c = m.mix(mu(m.ramp(b2, [(.46, 0), (.66, 1)]), .16), c, tuple(q*1.25 for q in col)); c = m.mix(mu(pore, .30), c, tuple(q*.45 for q in col))
    grime = m.noise(o, .30, 6, .66, .7); c = m.mix(mu(m.ramp(grime, [(.50, 0), (.72, 1)]), .22), c, (.16, .135, .10)); c = m.mix(mu(scr, .55), c, tuple(min(1, q*1.45+.05) for q in col))
    wd = m.mix(m.noise(comb(m, mu(x, .2), mu(y, 9.), mu(z, 9.)), 1., 4, .65), wood, tuple(q*.42 for q in wood)); c = m.mix(chip, c, under); c = m.mix(deep, c, wd)
    a0 = m.n('ShaderNodeTexImage', {'Vector': comb(m, m.math('DIVIDE', ad(x, 20.), 40.), m.math('DIVIDE', ad(y, 26.), 30.), 0.)}, image=picture('marks', 2400, 1800, MARKS), extension='EXTEND'); c = m.mix(1., c, a0.outputs[0], 'MULTIPLY')
    rg = smudge(m, o, .40, .22, .10); rg = ad(rg, mu(su(b1, .5), .16)); rg = ad(rg, mu(chip, .30)); rg = ad(rg, mu(scr, .15)); m.to('base', c).to('rough', m.math('ADD', rg, 0., None, True))
    h = ad(ad(mu(b1, 1.), mu(b2, 1.5)), ad(mu(fine, .25), mu(pore, -.7))); h = ad(h, mu(scr, -.5)); big = m.bump(ad(chip, deep), .9, -.022); m.to('Normal', m.bump(h, .80, .030, big)); return m.m
CHIPS = r'''
a=np.zeros((H,W),np.float32); Y,X=np.mgrid[0:H,0:W].astype(np.float32); X=X/50-20; Y=14-Y/50; r=np.random.default_rng(17)        # centimetres on the dresser top: x, y, half length, half width, turn
S=[(-9.6,-8.1,.62,.30,.2),(-7.2,-3.4,.20,.15,1.),(-12.7,-1.3,.85,.26,.1),(6.9,-2.6,.24,.16,.5),(12.9,6.6,.55,.30,.4),(14.6,-10.6,.9,.45,.3),(-15.2,-6.4,1.0,.42,-.1),(4.4,-7.4,.20,.13,0),(-4.4,-8.3,.36,.18,.3),(-6.6,-10.4,.5,.22,.1),(15.4,2.4,.4,.2,1.2),(-17.2,-10.5,.8,.5,.4),(8.8,-9.9,.3,.18,.9),(-11.2,1.9,.3,.2,.3)]
S+=[(u*.951-(-.52)*.309, 6.52+u*.309+(-.52)*.951, r.uniform(.05,.30), r.uniform(.04,.09), .314) for u in r.uniform(-13,13,28)]
S+=[(r.uniform(-19,19),r.uniform(-15,13),q,q*r.uniform(.5,1),r.uniform(0,3)) for q in .03+.10*r.random(70)**3]
T=[]
for x,y,l,w,t in S:
    if l<.18: T.append((x,y,l,w,t)); continue
    for _ in range(5): q=r.uniform(-1,1); T.append((x+q*l*.8*np.cos(t)+r.normal(0,w*.35),y+q*l*.8*np.sin(t)+r.normal(0,w*.35),l*r.uniform(.25,.60),w*r.uniform(.35,.95),t+r.normal(0,.7)))
for x,y,l,w,t in T: u=(X-x)*np.cos(t)+(Y-y)*np.sin(t); v=-(X-x)*np.sin(t)+(Y-y)*np.cos(t); a=np.maximum(a,np.clip(1.25-((u/l)**2+(v/w)**2)**.5*.75,0,1))
im=Image.fromarray((a*255).astype(np.uint8)).convert('RGB')
'''
MARKS = HAND+r'''
im=Image.new('RGB',(W,H),(255,255,255)); D=ImageDraw.Draw(im); Y,X=np.mgrid[0:H,0:W].astype(np.float32); T=np.ones((H,W),np.float32); r=np.random.default_rng(3)
def nz(s,seed): q=np.random.default_rng(seed); return np.asarray(Image.fromarray((q.random((max(2,H//s),max(2,W//s)))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC),np.float32)/255
for cx,cy,R,k in ((470,1330,236,.20),(1840,1080,205,.13)): q=np.hypot(X-cx,Y-cy)+6*nz(120,int(cx)); T*=1-k*np.exp(-((q-R)/5.5)**2)*np.clip(nz(200,int(cx)+1)*2.4-.6,0,1)-k*.12*(q<R)
im=Image.fromarray((np.array([255,250,240])*(T[...,None]*1.0)).clip(0,255).astype(np.uint8)); p=Pen(15,ink=(30,28,40),a=.62,seed=3,wob=.03); p.stroke([(690,1700),(760,1640),(840,1655)],True,90); p.stroke([(705,1722),(800,1676)],False,90); p.done(); p=Pen(9,ink=(170,40,90),a=.7,seed=5); p.stroke([(1900,700),(1935,660),(1990,668)],True,60); p.done(); im=im.filter(ImageFilter.GaussianBlur(1.1))
'''
def M_mirror():
    m = Mat('silver', base=(.86, .885, .875), metal=1, rough=.012); f = tex(m, picture('smear', 2400, 1200, SMEAR, 'Non-Color')); d = m.n('ShaderNodeBsdfPrincipled', {'Base Color': (.60, .60, .58), 'Roughness': .38, 'Specular IOR Level': .5}); x = m.n('ShaderNodeMixShader', {0: m.math('MULTIPLY', f, .20), 1: m.b.outputs[0], 2: d.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def M_note(img):
    m = Mat('note', rough=.80, spec=.10); o = m.coord('Object'); f = m.noise(o, 26., 4, .72); cl = m.noise(o, 1.6, 3); c = m.mix(m.math('MULTIPLY', f, .22), tex(m, img), (.70, .52, .10), 'MULTIPLY'); c = m.mix(m.math('MULTIPLY', cl, .30), c, (.78, .70, .50), 'MULTIPLY'); m.to('base', c).to('Normal', m.bump(f, .28, .004)); t = m.n('ShaderNodeBsdfTranslucent', {'Color': c}); x = m.n('ShaderNodeMixShader', {0: .22, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def M_elastic(col, seed=0):
    m = Mat('elastic', rough=.78, sheen=.35, spec=.25); u = sep(m, m.coord('UV')); a = m.math('SINE', m.math('MULTIPLY_ADD', u[0], 62., m.math('MULTIPLY', u[1], TAU*3))); b = m.math('SINE', m.math('MULTIPLY_ADD', u[0], 62., m.math('MULTIPLY', u[1], -TAU*3))); h = m.math('ADD', m.math('ABSOLUTE', a), m.math('ABSOLUTE', b)); m.to('base', m.mix(m.math('MULTIPLY', h, .5), tuple(q*.45 for q in col), col)).to('Normal', m.bump(h, .8, .010)); return m.m

# ------------------------------------------------------------------ laying things down
def under(tree, x, y, r=0.):
    """highest support below a round thing of radius r at x, y"""
    z = 0.
    for q in ((0, 0),) if not r else ((0, 0), (r, 0), (-r, 0), (0, r), (0, -r)):
        h = tree.ray_cast(Vector((x+q[0], y+q[1], 30)), Vector((0, 0, -1)))[0]
        if h is not None: z = max(z, h.z)
    return z
def drape(P, rad, tree=None, closed=False, soft=9, it=14):
    """a soft line laid along P (x, y): it rests on what is there and climbs over itself where it crosses"""
    P = np.asarray(P, float)[:, :2]; n = len(P); lo = np.array([under(tree, *p, rad*.8) if tree else 0. for p in P])+rad; Z = lo.copy(); ker = np.hanning(2*soft+3)[1:-1]; ker /= ker.sum(); D = np.hypot(P[:, None, 0]-P[None, :, 0], P[:, None, 1]-P[None, :, 1]); step = np.median(np.hypot(*np.diff(P, axis=0).T)); gap = max(6, int(5*rad/step)); I, J = np.where((D < 2*rad)); k = (I-J > gap) & ((not closed) | (I-J < n-gap)); I, J = I[k], J[k]; ht = np.sqrt(np.maximum(0, (2*rad)**2-D[I, J]**2))
    for _ in range(it):
        for i, j, h in zip(I, J, ht): Z[i] = max(Z[i], Z[j]+h)
        S = np.convolve(np.pad(Z, soft, 'wrap' if closed else 'edge'), ker, 'valid'); Z = np.maximum(np.maximum(S, lo), np.minimum(Z, S+.35*rad))
    return np.column_stack([P, Z])
def wire(name, P, rad, mat, sides=12, closed=False): v, f, uv = tube(P, rad, sides, closed, up=(0, 0, 1)); return mesh(name, v, f, mat, True, None, uv)

# ------------------------------------------------------------------ the set
class Dresser:
    MIR = (0., OFF/math.cos(YAW), 0.)
    def __init__(s, state='dusk'):
        s.state, _, at = state.partition('+'); s.shout = float(at[1:]) if at[:1] == 'n' else None; s.r0 = float(at[1:]) if at[:1] == 'r' else None; s.t0 = float(at) if at and at[0] not in 'nrk' else None; st = s.state; dark_room((.0025, .0025, .0028)); s.ev = .35
        blue = st == 'gotit'; s.dot = dot('blue' if blue else 'stone', iris=0., lift=.35, lean=.06, level=1.25)
        next(n for n in s.dot.ringm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.27, .26, .25, 1)      # unlit, the ring is a quiet grey line: the drawn part must read in one look
        if st == 'fight': s.dot.pose(.02, .10, math.radians(-25), .05)
        if st == 'sleep': s.sleep(); return
        s.room(); s.top(); s.mirror(); s.note(blue); s.lamp(); s.things(); s.dust(); s.lights(st)
        T = (0, 0, 3.1); N = (.55, 0, 2.75)                                      # at night the frame gives the mirrored ring its place: Dot at 47 %, 58 %
        if st == 'dusk': s.views = dict(start=view(65, 50, -78, 26, T, 8.), mid=view(65, 42, -92, 26, T, 8.), end=view(65, 35, -106, 26, T, 8.), out=view(65, 22, -107, 25, (-3.2, -1.5, 3.1), 8.))
        if st == 'night': s.views = dict(start=view(85, 45, -101, 26, (-.7, .2, 3.4), 11.), mid=view(85, 42, -104, 26, (-.8, .2, 3.4), 11.), end=view(85, 38, -106, 26, (-.5, .1, 3.3), 11.), out=view(85, 46, -112, 26, T, 11.))
        if st == 'fight': s.views = dict(arrive=view(50, 27, -66, 34, T, 8.), hold=view(50, 27, -90, 34, T, 8.), leave=view(50, 27, -114, 34, T, 8.))
        if st == 'gotit': s.views = dict(start=view(50, 34, -84, 28, T, 13., (0, -2.4, 4.2)), end=view(50, 31, -84, 28, T, 13., (0, -2.4, 4.2)))
        s.views['wide'] = view(40, 92, -96, 14, (4, 4, 11), 4., (0, -4, 4))                    # not in the script: shows lamp, mirror and wall together
        if st == 'night': s.ring_at(.62 if s.t0 is None else s.t0, None)
        if at[:1] == 'k': s.rehearse(float(at[1:]))
        if s.shout is not None: s.note_at(s.shout, None)
        if s.r0 is not None: s.ring_at(s.r0, None)
        if st == 'dusk' and s.t0 is not None: s.cards_drop(s.t0, None)
        if st == 'fight' and s.t0 is not None: s.ties_at(s.t0, None)
    def sleep(s):
        """scene 8 of the third script: the lamp is off, still moonlight, a leaf shadow that never moves, a glass of water, a closed book"""
        s.ev = .95; s.room(); s.top(); s.lamp(); s.win = area('dusk', (-84, -18, 56), (0, 0, 2), (66, 92), 5200., (.30, .46, 1.)); s.bulb_w = 60000.; s.bulb = lamp_bulb((LAMP[0], LAMP[1], 22.6), 0., (1., .73, .48), 2.4); s.lamp_at(0., None)
        s.moon = sun(197., 24., 1.5, (.56, .70, 1.), .006); lf = Mat('leafs', base=(.02, .03, .015), rough=.8).m; r = np.random.default_rng(11); L = []
        for i in range(30):
            a, b, z = r.uniform(-48, 12), r.uniform(5.5, 9.5), r.uniform(18, 92); n = 12; t = np.linspace(-1, 1, n); w = b*.30*(1-t*t)**.8; up = [(t[j]*b, w[j]) for j in range(n)]; lo = [(t[j]*b, -w[j]) for j in range(n-1, -1, -1)]; th = r.uniform(-1.9, -.7); P = [(-96.+r.uniform(-5, 5), a+u*math.cos(th)-v*math.sin(th), z+u*math.sin(th)+v*math.cos(th)) for u, v in up+lo]; L.append(mesh('leaf', np.array(P), [tuple(range(len(P)))], lf, False))
        for o in L: o.visible_camera = False
        gl = M_clear('tumbler', (.95, .98, 1.)); g = lathe('tumbler', fillet([(0, 0), (2.7, 0), (2.95, .3), (3.25, 9.6), (3.07, 9.6), (2.80, .75), (2.6, .62), (0, .62)], [0, .3, .3, .06, .06, .3, .2, 0], 5), gl, 128); wt = M_clear('water', (.97, .99, 1.), 1.33) if 'ior' in M_clear.__code__.co_varnames else M_clear('water', (.97, .99, 1.)); w = lathe('waterb', [(0, .66), (2.62, .68), (2.80, .9), (3.0, 6.55), (0, 6.5)], wt, 96); [setattr(o, 'location', (11.6, 5.2, 0)) for o in (g, w)]
        b1 = book((3.0, 19.5, 1.25), 2.5, 13., 19., 'Nine Kinds of Rain', (.10, .14, .20), (.80, .72, .52), math.pi+.30, 3, False); s.views = dict(a=view(65, 45, -90, 26, (0, 0, 3.0), 6.3))
    def rehearse(s, t):
        """a test of the moving parts as the film will use them: keys on three frames round t seconds; frame 1 is the one shown"""
        for k in (0, 1, 2):
            q = t+(k-1)/24; s.lamp_at(1+.12*math.sin(q*TAU*2), k); s.note_at(q, k)
            if s.state == 'dusk': s.cards_drop(q, k); s.ring_run(49.8+q, k, 49.8, 52.55, (50.30, 51.45, 52.60))
            if s.state == 'night': s.ring_run(63.9+q, k, 63.9, 66.65)
            if s.state == 'fight': s.ties_at(q, k)
        linear_all(); bpy.context.scene.render.use_motion_blur = True
    # -------------------------------------------------------------- the room and the light
    def room(s):
        w = M_wall('nwall', (.44, .385, .34)); rbox('wall_back', (340, 5, 260), 0, w, None, 1, (40, 41, 45)); rbox('wall_r', (5, 330, 260), 0, w, None, 1, (170, -120, 45)); rbox('wall_f', (340, 5, 260), 0, w, None, 1, (40, -280, 45)); rbox('ceil', (340, 330, 5), 0, M_wall('nceil', (.62, .60, .56)), None, 1, (40, -120, 172))
        rbox('floor', (340, 330, 4), 0, M_timber('nfl', (.36, .22, .125), (.15, .078, .036), 11., 1, .34, .42), None, 1, (40, -120, -84)); wh = M_paint('nwin', (.58, .56, .50), .4); window(C_(), 'x', -68., (-52, 16), (2, 96), w, wh, (2, 2), ext=(-285, 44, -84, 172))
        # what the mirror's upper part sees, far out of focus: her bed, unmade
        r = np.random.default_rng(4); U, V = np.meshgrid(np.linspace(0, 1, 150), np.linspace(0, 1, 90), indexing='ij'); X, Y = -58+U*200, -235+V*110; P = np.stack([X.ravel()*.03, Y.ravel()*.03, 0*X.ravel()], -1); ed = np.minimum(np.minimum(U, 1-U)*200, np.minimum(V, 1-V)*110); Z = -27+7*np.abs(rnoise(P, 1.4, 3, 4)).reshape(X.shape)+3*np.sin(X*.09+np.sin(Y*.06)*2)*np.sin(Y*.05)-42*np.exp(-ed/5.)
        mesh('duvet', np.stack([X, Y, Z], -1).reshape(-1, 3), grid_faces(150, 90), M_cloth('duv', (.30, .33, .40), .12, ((.55, .54, .50), 3.2, 11.)), True, None, np.stack([X, Y], -1).reshape(-1, 2)); rbox('bed', (194, 104, 46), 4, M_timber('bedw', (.34, .20, .11), (.14, .07, .03)), None, 3, (42, -180, -60)); o = rbox('pillow', (44, 62, 15), 7, M_cloth('pil', (.62, .59, .54), .1), None, 6, (100, -180, -16)); o.rotation_euler = (.08, .2, .1)
    def lights(s, st):
        s.win = area('dusk', (-84, -18, 56), (0, 0, 2), (66, 92), dict(dusk=74000.).get(st, 7500.), (.36, .58, 1.) if st == 'dusk' else (.30, .46, 1.)); s.bulb_w = dict(dusk=33000., night=66000., fight=62000., gotit=58000.)[st]; s.bulb = lamp_bulb((LAMP[0], LAMP[1], 22.6), s.bulb_w, (1., .66, .38) if st == 'dusk' else (1., .73, .48), 2.4); s.lamp_at(1., None)
    def lamp_at(s, level, k=None):
        """the lamp breathing: 1 = as lit. Light, bulb and shade together"""
        s.bulb.data.energy = s.bulb_w*level; e = s.glow; e.default_value = 26.*level
        if k is not None: s.bulb.data.keyframe_insert('energy', frame=k); e.keyframe_insert('default_value', frame=k)
    def ring_at(s, p, k=None, level=1.5, warm=None):
        """scene 09 and 12: p 0..1, how much of the circle is drawn, from one bright point at the front, running to the right. warm raises the closed ring"""
        s.dot.light(k, draw_th=-math.pi/2-.03, draw_len=.06+p*6.30, level=level if warm is None else warm, head_a=4.*(1-ss(.97, 1., p)))
    def ring_run(s, t, k, t0, t1, ums=(), level=1.5):
        """the light walks round while she speaks: it sets off at t0 and would close at t1. At each um (film seconds) it flinches for 5 frames, falls back to the start and sets off again.
        Scene 09: ring_run(t, k, 49.8, 52.55, (50.30, 51.45, 52.60)).  Scene 12: ring_run(t, k, 63.9, 66.65); it warms by itself in the half second after it closes"""
        a, full, F = t0, t1-t0, 5/24
        for u in ums:
            if u <= t < u+F: x = (t-u)/F; p = clamp((u-a)/full, 0, .96)*(1-ss(.30, 1., x)); s.ring_at(p, k, level*(1+1.1*math.exp(-((x-.15)/.12)**2)-.75*math.exp(-((x-.62)/.25)**2))); return p
            if t >= u+F: a = u+F
        p = clamp((t-a)/full, 0, 1.); s.ring_at(p, k, level, level*(1+.55*ss(0, .5, t-a-full)) if p >= 1 else None); return p
    # -------------------------------------------------------------- the dresser
    def top(s):
        s.paint = M_dresser(); o = rbox('dtop', (104, 60, 2.4), .42, s.paint, None, 5, (6, 8, -1.2)); s.table = o; rbox('dbody', (100, 56, 70), .4, s.paint, None, 3, (6, 9.5, -37.6))
        r = np.random.default_rng(3); lac = Mat('lacdrip', base=(.50, .36, .58), rough=.08, coat=.6).m
        for x, y, q in ((-7.1, -6.0, .23), (-6.55, -6.35, .10), (12.4, 1.6, .16)): v = [(q*math.cos(a)*(1+.12*math.sin(a*3+x)), q*math.sin(a)*(1+.12*math.cos(a*2+y))) for a in np.linspace(0, TAU, 28, endpoint=False)]; V = np.vstack([np.column_stack([np.array(v)*k, np.full(28, z)]) for k, z in ((1., -.01), (.97, .022), (.80, .046), (.45, .055), (.02, .056))]); ob = mesh('drip', V, np.array([(i*28+j, i*28+(j+1) % 28, (i+1)*28+(j+1) % 28, (i+1)*28+j) for i in range(4) for j in range(28)]), lac); ob.location = (x, y, 0)
    # -------------------------------------------------------------- the mirror, and what stands behind it
    def mirror(s):
        g = s.mir = empty('mirror', None, s.MIR); n = np.array([math.sin(YAW)*math.cos(LEAN), -math.cos(YAW)*math.cos(LEAN), math.sin(LEAN)]); ux = np.array([math.cos(YAW), math.sin(YAW), 0.]); uy = -n; uz = np.cross(ux, uy); s.n, s.ux, s.uz = n, ux, uz; M = Matrix.Identity(4)
        for i in range(3): M[i][0], M[i][1], M[i][2], M[i][3] = ux[i], uy[i], uz[i], s.MIR[i]+(.03 if i == 2 else 0)
        g.matrix_world = M; a, b, h, t, w, d = MU0+.6, MU1-.6, MH-.6, MT, BEV, .26; z0 = .6; I = [(a+w, 0, z0+w), (b-w, 0, z0+w), (b-w, 0, h-w), (a+w, 0, h-w)]; O = [(a, d, z0), (b, d, z0), (b, d, h), (a, d, h)]; sv = M_mirror(); V = I+O
        uv = [((x-a)/(b-a), z/12.25) for x, _, z in V]; me = mesh('glass', V, [(0, 1, 2, 3)]+[(4+i, 4+(i+1) % 4, (i+1) % 4, i) for i in range(4)], sv, False, None, uv); eg = Mat('gedge', base=(.10, .17, .145), rough=.16, spec=.8); eo = eg.coord('Object'); eg.to('rough', eg.math('MULTIPLY_ADD', eg.noise(eo, 3, 4), .3, .06)); E_ = [(a, d, z0), (b, d, z0), (b, d, h), (a, d, h), (a, t, z0), (b, t, z0), (b, t, h), (a, t, h)]; ed = mesh('gedge', E_, [(i, i+4, (i+1) % 4+4, (i+1) % 4) for i in range(4)]+[(4, 7, 6, 5)], eg.m, False)
        # the ground edge between flat and bevel: a hair of light
        ln = [wire('gl', np.array([I[i], I[(i+1) % 4]], float)+[0, .004, 0], .011, eg.m, 6) for i in range(4)]; br = Mat('gilt', metal=1, rough=.30); bo = br.coord('Object'); bn = br.noise(bo, .8, 7, .7, .6); br.to('base', br.mix(br.ramp(bn, [(.44, 0), (.66, 1)]), (.50, .33, .135), (.105, .062, .032))).to('rough', br.math('MULTIPLY_ADD', bn, .42, .10)).to('Normal', br.bump(br.noise(bo, 5., 4, .7), .25, .012)); fr = []
        for (x0, x1, z_0, z_1) in ((MU0, MU1, 0, .78), (MU0, MU1, MH-.78, MH), (MU0, MU0+.78, .79, MH-.79), (MU1-.78, MU1, .79, MH-.79)): fr += [rbox('rail', (x1-x0, .92, z_1-z_0), .20, br.m, None, 5, ((x0+x1)/2, .14, (z_0+z_1)/2)), rbox('bead', (max(.12, x1-x0-1.3) if x1-x0 > 2 else .14, .14, max(.12, z_1-z_0-1.3) if z_1-z_0 > 2 else .14), .06, br.m, None, 3, ((x0+x1)/2 if x1-x0 > 2 else (x1-.02 if x0 == MU0 else x0+.02), -.02, (z_0+z_1)/2 if z_1-z_0 > 2 else (z_1-.02 if z_0 == 0 else z_0+.02)))]
        parent([me, ed]+ln+fr, g)
        # three books lying behind, that it leans on
        z = 0.
        for (w_, d_, h_, t_, c_, k_, u0, rr) in ((3.3, 15.5, 23.0, 'The Salt Road', (.12, .17, .20), (.80, .72, .52), -9.4, .010), (2.3, 14.2, 21.5, 'How to Draw Hands', (.46, .13, .07), (.90, .84, .70), -8.2, -.030), (2.7, 13.5, 20.0, 'Night Swimming', (.52, .44, .26), (.10, .10, .12), -8.9, .015)):
            f = MT+.03+(z+w_)*math.tan(LEAN)+.55; p = np.array(s.MIR)+ux*u0-np.array([n[0], n[1], 0])*f; bk = book((p[0], p[1], z+w_/2), w_, d_, h_, t_, c_, k_, YAW+rr, seed=int(w_*10), standing=False); z += w_+.02
            for q in bk.children:
                if q.name.startswith('sp'): l = q.data.uv_layers[0].data; a_ = np.empty(len(l)*2, np.float32); l.foreach_get('uv', a_); a_[1::2] = 1-a_[1::2]; l.foreach_set('uv', a_)
    # -------------------------------------------------------------- the sticky note
    def note(s, got):
        S = 7.6; n = 56; U, V = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing='ij'); q = 1-V; free = np.clip((q-.20)/.80, 0, 1); x0 = np.stack([(U-.5)*S, -(.014+.55*free**2.1*(1+.30*(U-.5))+.10*free**1.5*np.sin(U*5.+.6)+.02*free*np.sin(V*11+U*3)), -q*S*(1-.010*free)], -1).reshape(-1, 3)
        o = s.nt = mesh('note', x0, grid_faces(n, n)[:, ::-1], M_note(picture('note_got' if got else 'note', 1400, 1400, GOT if got else NOTE)), True, None, np.stack([U, V], -1).reshape(-1, 2)); o.parent = s.mir; o.location = (8.7, 0, .28+S); o.rotation_euler = (0, .030, 0); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .011; so.offset = 0
        o.shape_key_add(name='Basis'); F, Uf = free.ravel(), U.ravel()
        for k, d in dict(lift=-1.9*F**1.8, wave=-.55*F**1.2*np.sin(F*5.2), twist=-1.1*F**1.6*(Uf-.42)).items(): kb = o.shape_key_add(name=k); c = x0.copy(); c[:, 1] += d; c[:, 2] += .22*np.abs(d)*F; kb.data.foreach_set('co', c.astype(np.float32).ravel()); kb.slider_min = -1.; kb.slider_max = 2.
    def note_at(s, t, k=None, amp=1.):
        """a gust or a shout hits the note at t = 0 (seconds): the free end lifts, shivers, settles by 1.2 s"""
        t = max(0., t); on = ss(0, .05, t); e = math.exp(-3.4*t)*on; v = dict(lift=amp*e*(.55+.45*math.cos(TAU*6.5*t)), wave=amp*e*.9*math.sin(TAU*8.5*t+.4), twist=amp*e*.8*math.sin(TAU*5.1*t))
        for n, q in v.items():
            kb = s.nt.data.shape_keys.key_blocks[n]; kb.value = q
            if k is not None: kb.keyframe_insert('value', frame=k)
    # -------------------------------------------------------------- the lamp
    def lamp(s):
        g = empty('lamp', None, (*LAMP, 0)); cr = Mat('lampc', rough=.16, coat=.5, coat_rough=.05); o = cr.coord('Object'); a = cr.noise(o, .5, 5, .65); sp = cr.ramp(cr.noise(o, 7., 2, .5), [(.66, 0), (.70, 1)]); cr.to('base', cr.mix(cr.math('MULTIPLY', sp, .7), cr.mix(a, (.50, .43, .34), (.62, .56, .46)), (.16, .09, .05))).to('Normal', cr.bump(a, .3, .06)); br = M_metal('lbrass', (.66, .47, .20), .24, .3, 'Z', .35)
        P = [lathe('lfoot', fillet([(0, 0), (4.0, 0), (4.1, .5), (3.6, 1.0), (4.9, 4.2), (5.1, 6.6), (3.6, 10.0), (1.5, 12.2), (1.25, 13.2), (0, 13.2)], [0, .2, .3, .5, 2, 2, 2, 1, .2, 0], 8), cr.m, 128), lathe('lneck', fillet([(0, 13.1), (1.4, 13.1), (1.4, 13.6), (.55, 13.9), (.55, 17.2), (1.5, 17.6), (1.7, 20.2), (0, 20.2)], .12, 4), br, 64)]
        lin = M_cloth('shade', (.80, .71, .56), .095, None, .62); a = np.linspace(0, TAU, 160, endpoint=False); zz = np.linspace(17.0, 31.0, 40); V = [((9.2-(z-17)*.19)*math.cos(q)*(1+.004*math.sin(q*9)), (9.2-(z-17)*.19)*math.sin(q)*(1+.004*math.sin(q*7)), z) for q in a for z in zz]; sh = mesh('shade', V, grid_faces(160, 40, True), lin, True, None, [(i/160*55, z) for i in range(160) for z in zz]); so = sh.modifiers.new('s', 'SOLIDIFY'); so.thickness = .06; P.append(sh)
        for z, r_ in ((17.0, 9.22), (31., 6.56)): P.append(wire('hem', np.stack([r_*np.cos(a), r_*np.sin(a), 0*a+z], -1), .16, M_cloth('hem', (.55, .43, .28), .06), 10, True))
        e = Mat('bulb', rough=.3); e.set('emit', (1, .66, .36)); s.glow = e.b.inputs['Emission Strength']; s.glow.default_value = 26.; b = lathe('bulb', fillet([(0, 20.2), (1.3, 20.2), (1.5, 21.2), (2.9, 23.4), (2.0, 25.8), (0, 26.2)], [0, .1, .6, 1.4, 1.2, 0], 8), e.m, 48); b.visible_diffuse = False; P.append(b); b.visible_shadow = False
        c = wire('pull', [(-3.1, 2.2, z) for z in np.linspace(18.5, 9.6, 90)], .035+.055*np.abs(np.sin(np.linspace(0, 45*math.pi, 90))), br, 8); P += [c, lathe('knob', fillet([(0, 8.2), (.34, 8.3), (.42, 8.9), (.2, 9.6), (0, 9.7)], .12, 5), br, 32)]; P[-1].location = (-3.1, 2.2, 0); parent(P, g); s.lampg = g
        w = Mat('cord', base=(.10, .065, .04), rough=.6).m; q = catmull([(LAMP[0]-1.5, LAMP[1]+3.5), (18.6, 0.5), (17.6, 5.4), (15.6, 9.2), (15.9, 14.0), (19.8, 18.5), (24., 24.), (23., 33), (25, 38)], 40)[:, :2]; q = np.column_stack([q, np.full(len(q), .17)]); q[:, 2] += .10*np.exp(-((np.arange(len(q))-90)/30.)**2); [wire('cord', q+np.array([dx, dy, 0]), .155, w, 10) for dx, dy in ((0, 0), (.27, .10))]; o = rbox('switch', (1.7, 5.6, 1.5), .55, M_black('sw', .35, (.09, .055, .035)), None, 5, (15.75, 11.2, .75), (0, 0, .08)); o2 = cyl('wheel', .62, .35, M_black('swk', .5, (.20, .15, .11)), None, (15.6, 11.2, 1.45), .1, 32)
    # -------------------------------------------------------------- everything that lives on the dresser
    def tie(s, path, rad, col, tree=None, crimp=False, name='tie'):
        P = drape(path, rad, tree, True); o = wire(name, P, rad, M_elastic(col), 14, True)
        if crimp: v, f, uv = tube(P[4:4+max(4, int(.6/np.linalg.norm(P[1]-P[0])))], rad*1.12, 14, up=(0, 0, 1)); c = mesh('crimp', v, f, M_metal('crimp', (.70, .66, .58), .2)); c.parent = o
        return o
    def oval(s, x, y, a, b, rot, seed, n=150):
        r = np.random.default_rng(seed); t = np.linspace(0, TAU, n, endpoint=False); R = 1+.05*np.sin(2*t+r.uniform(0, 6))+.045*np.sin(3*t+r.uniform(0, 6))+.02*np.sin(5*t+r.uniform(0, 6)); X, Y = a*R*np.cos(t), b*R*np.sin(t); return np.stack([x+X*math.cos(rot)-Y*math.sin(rot), y+X*math.sin(rot)+Y*math.cos(rot)], -1)
    COL = ((.020, .018, .018), (.16, .085, .045), (.30, .060, .10), (.022, .020, .022), (.40, .30, .22), (.030, .045, .095), (.018, .016, .016), (.26, .13, .16), (.10, .055, .032))
    def dish(s, x, y):
        cm = Mat('dish', rough=.20, coat=.35, coat_rough=.06); o = cm.coord('Object'); z = sep(cm, o)[2]; n = cm.noise(o, .8, 5, .65); sp = cm.ramp(cm.noise(o, 6.5, 2, .5), [(.655, 0), (.69, 1)]); c = cm.mix(n, (.62, .585, .52), (.50, .465, .40)); c = cm.mix(cm.math('MULTIPLY', cm.ramp(cm.math('MULTIPLY', z, .5), [(.86, 0), (.97, 1)]), .7), c, (.22, .115, .055)); c = cm.mix(cm.math('MULTIPLY', sp, .65), c, (.14, .08, .05)); cm.to('base', c).to('Normal', cm.bump(n, .35, .05)).to('rough', smudge(cm, o, .2, .14, .4))
        d = lathe('dish', fillet([(0, .12), (1.7, .12), (1.75, .0), (2.2, 0), (2.35, .22), (3.7, 1.55), (3.95, 1.92), (3.72, 2.0), (3.35, 1.52), (1.9, .52), (0, .42)], [0, .03, .05, .06, .1, .5, .07, .07, .6, .7, 0], 7), cm.m, 160); v = np.empty(len(d.data.vertices)*3, np.float32); d.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); th = np.arctan2(v[:, 1], v[:, 0]); v[:, :2] *= (1+.014*np.sin(2*th+1)+.008*np.sin(5*th))[:, None]; v[:, 2] *= 1+.03*np.sin(th*2+.4)*(v[:, 2] > 1); d.data.vertices.foreach_set('co', v.ravel()); d.data.update(); d.location = (x, y, 0); s.dishob = d; s.inside = []
        r = np.random.default_rng(12)
        for i in range(8): a = r.uniform(0, TAU); q = r.uniform(.1, 1.25); tr = bvh([d]+s.inside); s.inside.append(s.tie(s.oval(x+q*math.cos(a), y+q*math.sin(a), r.uniform(1.45, 2.0), r.uniform(.95, 1.5), r.uniform(0, 3), 40+i), r.uniform(.10, .165), s.COL[i], tr, i % 3 == 0, 'dtie'))
        s.inside.append(s.chain(x+.4, y+.3)); return d
    def marker(s, x, y, rot, cap, name, capped=True, capat=None):
        """a fat felt pen, 13.8 cm; lies on its side along rot"""
        g = empty(name, None, (x, y, .74)); g.rotation_euler = (0, 0, rot); bd = Mat('mbody', rough=.34, spec=.5); o = bd.coord('UV'); img = picture('mlabel', 1600, 460, f"D.rectangle((0,0,W,H),fill=(236,234,228)); D.rectangle((0,0,60,H),fill={tuple(int(255*q**(1/2.2)) for q in cap)}); D.text((120,120),'BOLDLINE',font=font('sans',150),fill=(30,30,34)); D.text((124,290),'permanent  chisel tip',font=font('sans',58),fill=(70,70,74)); D.rectangle((1430,0,1456,H),fill=(60,60,64)); D.line((124,392,1300,392),fill=(150,150,150),width=5)"); uv = sep(bd, o); bd.to('base', tex(bd, img, comb(bd, bd.math('DIVIDE', uv[1], 9.2), bd.math('SUBTRACT', 1., bd.math('FRACT', bd.math('MULTIPLY_ADD', uv[0], 1.7, .35))), 0.))); bo = bd.coord('Object'); bd.to('rough', smudge(bd, bo, .34, .2, .8)); cp = Mat('mcap', base=cap, rough=.30, coat=.15); cp.to('rough', smudge(cp, cp.coord('Object'), .3, .2, .9))
        B = [lathe('mb', fillet([(0, -5.2), (.60, -5.2), (.72, -4.9), (.72, 3.6), (0, 3.6)], [0, .08, .2, .05, 0], 5), bd.m, 64)]; ribs = [(.0, 3.4), (.79, 3.4)]+[(.79-.025*(i % 2), 3.6+i*.16) for i in range(12)]+[(.79, 5.6), (.765, 7.9), (.72, 8.36), (.62, 8.5), (.50, 8.5), (.46, 8.40), (0, 8.36)]; cpo = cpo0 = lathe('mc', ribs, cp.m, 72); q_ = rbox('clip', (.34, .13, 3.1), .06, cp.m, None, 4, (0, .93, 6.25), (.02, 0, 0)); q2 = rbox('clipr', (.34, .26, .34), .07, cp.m, None, 4, (0, .83, 7.65)); parent([q_, q2], cpo)
        if capped: B.append(cpo)
        else:
            cpo = lathe('mc', [(0, 8.1), (.60, 8.1), (.665, 7.7), (.665, 3.44), (.70, 3.40)]+ribs[1:], cp.m, 72); [setattr(q, 'parent', cpo) for q in (q_, q2)]; bpy.data.objects.remove(cpo0); tip = Mat('nib', base=tuple(q*.5 for q in cap), rough=.95).m; B += [lathe('mn', fillet([(0, 3.55), (.60, 3.55), (.56, 4.4), (.34, 4.8), (0, 4.8)], .08, 4), M_black('mneck', .5, (.55, .54, .52)), 48), rbox('tipp', (.42, .20, .9), .05, tip, None, 3, (0, 0, 5.1), (.0, .28, 0))]; cg = empty('capg', None, (*capat[:2], .79)); cg.rotation_euler = (math.pi/2, .4, capat[2]); cpo.parent = cg; cpo.location = (0, 0, -6.)
        k = empty('mk', None); k.rotation_euler = (math.pi/2, .7, 0); k.parent = g; parent(B, k); return g
    BALM = -1.0
    def balm(s, x, y, rot):
        g = empty('balm', None, (x, y, .80)); g.rotation_euler = (0, 0, rot); k = empty('bk', None); k.rotation_euler = (math.pi/2, s.BALM, 0); k.parent = g; img = picture('balm', 900, 640, "D.rectangle((0,0,W,H),fill=(214,72,66)); D.rectangle((0,470,W,640),fill=(246,226,206)); D.text((60,80),'cherry',font=font('serif',190),fill=(250,238,224)); D.text((66,300),'LIP BALM   SPF 15',font=font('sans',64),fill=(250,238,224)); D.text((66,500),'NET WT .15 OZ (4.25 g)',font=font('sans',50),fill=(120,40,40)); D.ellipse((640,120,740,220),fill=(120,14,20)); D.ellipse((720,170,820,270),fill=(140,18,24)); D.line((690,120,760,40,770,170),fill=(60,90,40),width=9)"); m = Mat('balmb', rough=.26, coat=.2); uv = sep(m, m.coord('UV')); m.to('base', tex(m, img, comb(m, m.math('DIVIDE', m.math('SUBTRACT', uv[1], .85), 4.35), m.math('SUBTRACT', 1., m.math('FRACT', m.math('MULTIPLY', uv[0], 1.35))), 0.))); m.to('rough', smudge(m, m.coord('Object'), .26, .2, .9)); w = Mat('balmc', base=(.60, .055, .050), rough=.30); w.to('rough', smudge(w, w.coord('Object'), .3, .2, .9))
        parent([lathe('b0', fillet([(0, -3.35), (.70, -3.35), (.76, -3.2), (.76, 1.25), (0, 1.25)], [0, .05, .06, .02, 0], 4), m.m, 72), lathe('b1', fillet([(0, 1.20), (.70, 1.20), (.70, 1.30), (.80, 1.32), (.80, 3.2), (.70, 3.35), (0, 3.35)], [0, 0, 0, .03, .1, .06, 0], 4), w.m, 72)], k); return g
    def chain(s, x, y, seed=5):
        """a thin silver necklace let fall on the hair ties in the dish, one end over the rim"""
        r = np.random.default_rng(seed); K = [(x+4.2, y-.9), (x+2.6, y+.1), (x+1.0, y-.7), (x-.2, y+.35), (x+.9, y+.5), (x+1.3, y-.3), (x-.4, y-.9), (x-1.4, y-.1), (x-.6, y+.4), (x-2.2, y-.9), (x-3.6, y-1.7), (x-4.4, y-3.2)]; K = [(x+(a-x)*.55, y+(b-y)*.8) for a, b in K]; P = resample(catmull(np.array([(a+r.normal(0, .12), b+r.normal(0, .10), 0) for a, b in K]), 30), .150)[0]; P = drape(P, .055, bvh([s.dishob]+s.inside), False, 3); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; Zz = np.tile([0, 0, 1.], (len(P), 1)); Zz[::2] = np.cross(T[::2], [0, 0, 1.]); Zz += r.normal(0, .35, P.shape); Yy = np.cross(Zz, T); Yy /= np.linalg.norm(Yy, axis=1)[:, None]; Zz = np.cross(T, Yy)
        H = coll('links', hidden=True); a = np.linspace(0, TAU, 18, endpoint=False); v, f, uv = tube(np.stack([.112*np.cos(a), .066*np.sin(a), 0*a], -1), .021, 7, True); gm = M_metal('silver', (.78, .77, .75), .15); lk = mesh('link', v, f, gm, True, H); ob = instancer('chain', (P, T, Yy, Zz, np.ones((len(P), 3)), r.random(len(P))), [lk], None); e = P[-1]; pd = lathe('pend', [(0, -.035), (.30, -.035), (.335, 0), (.30, .035), (.26, .022), (0, .022)], gm, 48); pd.location = (e[0]+.1, e[1]-.2, e[2]+.02); pd.parent = ob; pd.rotation_euler = (.03, -.05, 0); return ob
    def pins(s, spots):
        bm = M_metal('pin', (.115, .085, .060), .30); t = np.linspace(0, 1, 60)
        for x, y, rot in spots: L = 4.6; a = np.stack([t*L-L/2, .10+.045*np.sin(np.clip((t-.38)/.5, 0, 1)*TAU*2.5), .055+0*t], -1); q = np.linspace(-math.pi/2, math.pi/2, 12); b = np.stack([L/2+.10*np.cos(q), .10*np.sin(q), .055+0*q], -1); c = np.stack([L/2-t*L*1.06, -.10+.03*t, .055+.05*t**4], -1); P = np.vstack([a[:, :] , b[::-1], c]); o = wire('bobby', resample(P, .06)[0], .048, bm, 8); o.scale = (1, 1, .8); o.location = (x, y, 0); o.rotation_euler = (0, 0, rot); [setattr(lathe('tp', [(0, -.075)]+[(.075*math.sin(w), -.075*math.cos(w)) for w in np.linspace(.3, 2.9, 8)]+[(0, .075)], M_black('pt', .3), 14), 'parent', o)]
    def cable(s, pts, rad=.165, name='usb'):
        w = Mat('usbw', base=(.70, .69, .665), rough=.42, sss=.08, sss_scale=.1); o = w.coord('Object'); w.to('rough', smudge(w, o, .42, .16, .7)).to('base', w.mix(w.ramp(w.noise(o, .8, 5, .7), [(.5, 0), (.8, 1)]), (.70, .69, .665), (.50, .475, .43))); P = drape(resample(catmull(np.array([(*p, 0) for p in pts], float), 40), .11)[0], rad, None, False, 12, 20); wire(name, P, rad, w.m, 14); T = P[0]-P[6]; an = math.atan2(T[1], T[0]); g = empty('plug', None, (P[0][0], P[0][1], .40)); g.rotation_euler = (0, 0, an); st = M_metal('usbs', (.62, .61, .60), .24, .4, 'X')
        q = lathe('relief', fillet([(0, -1.2), (.18, -1.2), (.30, 0), (0, 0)], .03, 3), w.m, 24); q.rotation_euler = (0, math.pi/2, 0); q.location = (.2, 0, -.2); q.scale = (1, 1, 1); parent([q, rbox('ph', (2.3, 1.25, .62), .24, w.m, None, 5, (1.3, 0, -.06)), rbox('ps', (.72, .86, .27), .125, st, None, 5, (2.75, 0, -.06)), rbox('pi', (.1, .62, .10), .04, M_black('pin_', .5), None, 2, (3.08, 0, -.06))], g); return P
    def bracelet(s, x, y, rot, seed=2):
        """a festival wristband cut off and kept: paper with a sticky tab, standing on its edge"""
        img = picture('band', 2600, 190, "D.rectangle((0,0,W,H),fill=(24,98,106)); D.line((0,24,W,24),fill=(196,214,204),width=5); D.line((0,H-24,W,H-24),fill=(196,214,204),width=5); [D.polygon([(x+q*30*np.cos(a),95+q*30*np.sin(a)) for a,q in zip(np.linspace(0,6.283,11)[:-1]+.3+x*.01,[1,.42]*5)],fill=(226,190,84)) for x in range(70,2600,170)]; [D.ellipse((x+80,90,x+92,102),fill=(196,214,204)) for x in range(70,2600,170)]; D.rectangle((1180,30,1560,H-30),fill=(24,98,106)); D.text((1200,95),'ADMIT  04417',font=font('mono',46),fill=(196,214,204),anchor='lm')"); t = np.linspace(0, 1, 170); a = .35+t*(TAU*1.17); R = 2.75+.32*t+.22*np.cos(2*a+.5)+.10*np.cos(3*a+1.); X, Y = R*np.cos(a)*1.12, R*np.sin(a)*.86; m = M_paper('band', img, (.86, .85, .83), .16, .55); V = [(X[i]+.05*math.sin(i*.09)*q, Y[i]+.05*q, .012+q*1.9+.10*math.sin(i*.030)) for i in range(170) for q in np.linspace(0, 1, 6)]; V = np.array(V); V[:, 2] -= np.repeat(V.reshape(170, 6, 3)[:, 0, 2]-.012, 6)*.9; o = mesh('band', V, grid_faces(170, 6), m, True, None, [(i/169, q) for i in range(170) for q in np.linspace(0, 1, 6)]); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .022; o.location = (x, y, 0); o.rotation_euler = (0, 0, rot); return o
    def polish(s, x, y, col=(.42, .29, .50), rot=0.):
        g = empty('polish', None, (x, y, 0)); g.rotation_euler = (0, 0, rot); parent([lathe('pb', fillet([(0, 0), (1.42, 0), (1.55, .3), (1.55, 2.9), (.72, 3.75), (.72, 4.0), (0, 4.0)], [0, .12, .15, .7, .3, .03, 0], 8), Mat('lacq', base=col, rough=.35, coat=1., coat_rough=.02, ior=1.5).m, 96), lathe('pc', fillet([(0, 3.95), (.86, 3.95), (.80, 5.6), (.62, 8.1), (0, 8.15)], [0, .06, .3, .12, 0], 6), M_black('pcap', .22, (.012, .012, .013), coat=.4), 72)], g); return g
    def card(s, i, seed, lines=None):
        L = [(('1. HI! IM NORA', 78), ('LOOK UP. SMILE!', 62), ('SUMMER JOB', 62), ('- ON TIME', 58), ('- GOOD W/ KIDS'.replace('/', ''), 58)), (('2. WHY HERE?', 74), ('- CLOSE TO HOME', 58), ('- I LOVE BOOKS', 58), ('- LEARN STUFF', 58)), (('3. MY STRENGTHS', 74), ('- PATIENT', 58), ('- FAST LEARNER', 58), ('- FUNNY?', 58)), (('4. ASK THEM!', 76), ('WHEN DO I START?', 60), ('WHO TRAINS ME?', 60))][i % 4]
        return M_paper(f'card{i % 4}', picture(f'card{i % 4}', 1500, 900, CARD([list(q) for q in L], 20+i % 4)), (.80, .785, .74), .10, .62)
    def things(s):
        st = s.state; r = np.random.default_rng(21); s.ties = []; s.cards = []
        if st == 'dusk': s.dish(-16.7, 6.4)
        if st != 'gotit': s.balm(9.0, 4.2, YAW+.10+math.pi/2)
        s.pins([(-13.0, -8.6, .5), (6.6, -6.9, 2.5)] if st != 'gotit' else [(-12.6, -7.6, .5), (-11.8, -8.2, 1.2)]); s.polish(-15.9, 12.4); s.polish(-19.3, 13.2, (.62, .40, .34), .4)
        if st == 'dusk':
            h = 0.; cw = (10.9, -4.5); a0 = -.17; k = rbox('cdlib', (12.7, 7.62, .026), .004, M_paper('cardblank', None, (.80, .785, .74), .0, .62), None, 1); k.hide_render = True
            for i in range(17): q = inst('cd', k.data, None, (cw[0]+r.normal(0, .035), cw[1]+r.normal(0, .03), h+.014), (0, 0, a0+r.normal(0, .006))); h += .029
            o = sheet('cdtop', 12.7, 7.62, s.card(0, 0), .16, 5, 40, 26); o.location = (cw[0]+.10, cw[1]-.05, h+.008); o.rotation_euler = (0, 0, a0+.022); s.lay_cards()
        if st in ('night', 'fight'):
            s.dish(10.4, -3.4) if st == 'night' else s.dish(11.2, -2.4); s.cable([(-6.9, -6.0), (-8.9, -5.0), (-12.2, -5.4), (-13.6, -7.4), (-11.4, -8.9), (-9.4, -7.2), (-10.6, -4.9), (-14.2, -4.6), (-16.4, -1.4), (-15.8, 3.2), (-15.2, 7.5), (-17.5, 14), (-22, 22), (-24, 34)]); s.marker(16.4, 4.8, -.35, (.012, .012, .014), 'mkblack')
            if st == 'night': s.bracelet(-12.0, -1.0, .3)
            s.lay_ties()
        if st == 'gotit':
            s.dish(-16.7, 6.3); s.bracelet(-10.9, -2.2, .1); s.marker(10.2, -4.4, -.62, (.45, .018, .030), 'mkred', False, (7.3, -1.8, 2.5)); s.cable([(16.6, 7.5), (14.6, 4.0), (15.8, 1.0), (18.2, 2.4), (17.0, 5.6), (19, 10), (22, 18), (26, 34)])
    # -------------------------------------------------------------- 53.75: the cards
    def lay_cards(s):
        """seven cards let go from above the frame: a corner lands first, each slaps flat, slides past Dot's left foot and stops by friction"""
        F = [(-11.6, -3.2, .32, .000), (-12.2, -2.1, .16, .014), (-10.9, -5.0, 1.32, .026), (-13.0, -5.7, .98, .040), (-11.3, -2.0, .10, .054), (-12.6, -3.4, -.18, .072), (-11.2, -4.9, .62, .092)]; s.fall = []; r = np.random.default_rng(8)
        for i, (x, y, a, t0) in enumerate(F):
            v = (120, 108, 97, 86, 72, 60, 50)[i]*r.uniform(.96, 1.04); d = math.radians(r.uniform(84, 108)); mu = 340.; o = sheet(f'card{i}', 12.7, 7.62, s.card(i+1, i), .14, 5, 34, 22); so = o.modifiers[0]; so.thickness = .024; o.shape_key_add(name='Basis'); kb = o.shape_key_add(name='flop'); c = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get('co', c); c = c.reshape(-1, 3); c[:, 2] += 1.1*(np.abs(c[:, 0])/6.35)**2; kb.data.foreach_set('co', c.ravel()); s.cards.append(o); s.fall.append(dict(end=(x, y), a=a, t0=t0, v=v, d=d, mu=mu, dur=v/mu, spin=r.uniform(-1, 1)*1.6, tilt=r.uniform(.30, .55), ax=d+r.normal(0, .5), h=.012+.034*i, up=r.uniform(10.5, 13.5), vz=r.uniform(190, 230)))
        s.slap = s.fall[0]['t0']+s.fall[0]['up']/s.fall[0]['vz']; s.cards_drop(-1., None)
    def cards_drop(s, t, k=None):
        """t = 0 is the first slap (53.75); let go .05 s before it, from above the frame. The others slap until .11, all lie still by .37. Earlier than that they are not rendered"""
        t = t+s.slap
        for o, f in zip(s.cards, s.fall):
            tc = f['t0']+f['up']/f['vz']; u = t-tc; q = clamp(u, 0, f['dur']); left = f['v']*(f['dur']-q)-.5*f['mu']*(f['dur']**2-q*q)                      # distance still to slide
            left += f['v']*max(0., -u)*.8; x = f['end'][0]-math.cos(f['d'])*left; y = f['end'][1]-math.sin(f['d'])*left; w = 1-q/f['dur']; ro = f['a']-f['spin']*f['dur']*.5*w*w-f['spin']*max(0., -u)
            ti = f['tilt'] if u <= 0 else f['tilt']*max(0., 1-u/.045)**1.4; ax = f['ax']; loc = ax-ro; half = 6.35*abs(math.cos(loc))+3.81*abs(math.sin(loc)); z = f['h']+half*math.sin(ti)+max(0., -u)*f['vz']; o.rotation_mode = 'QUATERNION'; Q = Quaternion((-math.sin(ax), math.cos(ax), 0), ti) @ Quaternion((0, 0, 1), ro); Q = Q if o.rotation_quaternion.dot(Q) >= 0 else -Q; o.rotation_quaternion = Q; o.location = (x, y, z); kb = o.data.shape_keys.key_blocks['flop']; kb.value = .8*math.exp(-max(0., u)*16)*math.cos(max(0., u)*60) if u > 0 else .5; hid = t < f['t0']-.02; o.hide_render = hid
            if hid: kb.value = 0
            if k is not None: key(o, 'rotation_quaternion', k); key(o, 'location', k); key(o, 'hide_render', k); kb.keyframe_insert('value', frame=k)
    # -------------------------------------------------------------- 68.75: the hair ties
    def lay_ties(s):
        """loose ties by Dot. Each is one ring with two poses worked out beforehand, before and after, and a hop between them"""
        n = 9 if s.state == 'fight' else 2; A = [((-7.7, -2.7), (-8.8, -2.2)), ((7.0, 1.2), (7.4, .9)), ((-7.2, 1.2), (-9.5, 1.0)), ((6.9, -4.6), (6.6, -6.4)), ((-10.7, -2.3), (-12.8, -1.4)), ((9.3, -7.7), (10.8, -9.6)), ((2.6, -7.2), (3.7, -9.0)), ((-3.4, -7.6), (-4.9, -9.7)), ((14.6, 2.6), (16.6, 3.4))]; r = np.random.default_rng(31); s.hop = []
        for i in range(n):
            a, b = r.uniform(1.2, 1.5), r.uniform(1.0, 1.3); rad = r.uniform(.12, .17); P = s.oval(0, 0, a, b, 0, 70+i); o = s.tie(P, rad, s.COL[(i*2+1) % 9], None, i % 3 == 1); o.shape_key_add(name='Basis'); kb = o.shape_key_add(name='squash'); c = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get('co', c); c = c.reshape(-1, 3); c = c*[1.22, .78, 1.]+np.stack([0*c[:, 0], 0*c[:, 0], .10*c[:, 0]**2], -1); kb.data.foreach_set('co', c.astype(np.float32).ravel()); kb.slider_min = -1; s.ties.append(o); s.hop.append(dict(p=A[i][0], q=A[i][1], rot=r.uniform(0, 6), spin=r.normal(0, 2.2), v=r.uniform(52, 92), tilt=r.uniform(.25, .8)*r.choice([-1, 1]), ax=r.uniform(0, 6), size=max(a, b)))
        s.ties_at(-1., None)
    def ties_at(s, t, k=None):
        """t seconds after Dot's foot hits (68.75): every tie jumps 1.4 to 4.3 cm, lands outward, bounces once, lies still by .34. Those in the dish shiver"""
        g = 981.
        for o, h in zip(s.ties, s.hop):
            t1 = 2*h['v']/g; v2 = h['v']*.30; t2 = 2*v2/g; u = max(0., t); T = t1+t2+.10; w = clamp(u/T); w = 1-(1-w)**1.7; z = h['v']*u-.5*g*u*u if u < t1 else (v2*(u-t1)-.5*g*(u-t1)**2 if u < t1+t2 else 0.); ti = h['tilt']*math.sin(math.pi*clamp(u/t1)) if u < t1 else h['tilt']*.25*math.sin(math.pi*clamp((u-t1)/t2)); o.rotation_mode = 'QUATERNION'; Q = Quaternion((math.cos(h['ax']), math.sin(h['ax']), 0), ti) @ Quaternion((0, 0, 1), h['rot']+h['spin']*w); Q = Q if o.rotation_quaternion.dot(Q) >= 0 else -Q; o.rotation_quaternion = Q; o.location = (lerp(h['p'][0], h['q'][0], w), lerp(h['p'][1], h['q'][1], w), max(0., z)+h['size']*abs(math.sin(ti))); kb = o.data.shape_keys.key_blocks['squash']; kb.value = .75*math.exp(-u*9)*math.sin(u*52) if t > 0 else 0.
            if k is not None: key(o, 'rotation_quaternion', k); key(o, 'location', k); kb.keyframe_insert('value', frame=k)
        for i, o in enumerate(getattr(s, 'inside', [])):
            o.location = (0, 0, abs(.22*math.exp(-max(0., t)*11)*math.sin(max(0., t)*(46+i*3))) if t > 0 else 0.)
            if k is not None: key(o, 'location', k)
    # -------------------------------------------------------------- lint, a hair, flakes
    def dust(s):
        r = np.random.default_rng(9); tr = bvh([o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.split('.')[0] in ('dtop',)]); m = Mat('lint', base=(.60, .56, .50), rough=1.).m; scatter(crumb_shapes(m, 3, 2), [(r.uniform(-20, 22), r.uniform(-14, 26)) for _ in range(420)], tr, .2, (.008, .040), 4, 'lint'); f = Mat('flake', base=(.40, .41, .36), rough=.5).m; scatter(crumb_shapes(f, 2, 5), [(r.uniform(-16, 18), r.uniform(-12, 14)) for _ in range(26)], tr, .2, (.03, .10), 6, 'flake')
        h = Mat('hair', base=(.055, .030, .018), rough=.35, spec=.5).m
        for K in ([(-14, -10), (-11.5, -8.8), (-9, -9.6), (-6.8, -8.0), (-6.9, -5.8), (-8.6, -5.2)], [(6.2, 3.4), (8.6, 2.0), (11.0, 2.8), (13.4, 1.0), (14.0, -1.4)], [(-13, 1.5), (-10.6, .2), (-7.4, .9), (-6.2, 2.6)]): P = catmull(np.array([(*p, 0) for p in K]), 30); P[:, 2] = .008+.05*np.abs(np.sin(np.linspace(0, 9, len(P)))); wire('strand', P, .0052, h, 5)
