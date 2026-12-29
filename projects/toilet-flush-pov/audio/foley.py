"""One-shot sounds, each built from what physically makes the noise. All return mono or stereo arrays whose sample 0 is the event itself
(whooshes and pre-echoes are made in mix.py). Levels are free: the desk normalises them."""
from .engine import *
def chirp(f0,f1,t60,dur=None,att=.003,curve=1.,late=.0): # a bubble that rises from f0 to f1 while it dies
    dur=dur or t60*1.1; t=np.arange(int(dur*SR))/SR; u=np.clip(t/(t60*.75),0,1)**curve; f=f0*(f1/f0)**u; p=TAU*np.cumsum(f)/SR; e=sm(t/att)*np.exp(-6.91*np.maximum(t-late,0)/t60)*np.minimum(1,(dur-t)/.01); return (np.sin(p)+.13*np.sin(2*p+.4)+.04*np.sin(3*p))*e
def put(o,t,x,g=1.): # mix x into o at t seconds
    i=int(t*SR); x=x[max(0,-i):]; i=max(i,0); m=min(len(x),len(o)-i)
    if m>0: o[i:i+m]+=x[:m]*g
def plop(seed=0,f0=285.,f1=860.,gap=.058,size=1.,drops=12): # slap - falling cavity note - closing bubble rising - jet drops
    o=np.zeros(int(1.6*SR)); r=rng(seed); n=int(.05*SR); t=np.arange(n)/SR
    put(o,0,tick(700,5200,2.2,(seed,1)),.55); put(o,0,tick(160,900,7,(seed,2)),.9*size); put(o,0,np.sin(TAU*(96*t-420*t*t))*np.exp(-t/.016)*sm(t/.0015),1.1*size)    # surface slap and the push of the body
    m=int((gap+.012)*SR); t=np.arange(m)/SR; L=.028+.075*(t/gap)**.8*size; f=343/(4*L); z=bp(r.normal(size=m),250,4500); y=np.zeros(m); p1=p2=0.                  # open cavity: a quarter-wave tube getting longer, blown by the splash
    y=np.sin(TAU*np.cumsum(f)/SR+.9*np.cumsum(lp(r.normal(size=m),60))/40)*(.6+.4*np.abs(lp(r.normal(size=m),300)*6)); put(o,.003,(y+z*.5)*sm(t/.006)*np.exp(-t/gap*1.1),.22)
    put(o,gap,chirp(f0,f1,.30,att=.004,curve=.8,late=.018),1.55*size); put(o,gap+.004,tick(300,1400,5,(seed,3)),.35)                                                     # the air pocket pinches off and rings: the note everyone knows
    put(o,gap+.062,chirp(f0*1.9,f1*1.75,.12,att=.002),.34); put(o,gap+.118,chirp(f0*2.7,f1*2.2,.08,att=.002),.17)
    q=gap+.15+np.sort(r.random(drops))**1.5*.75
    for i,a in enumerate(q): R=np.exp(r.uniform(np.log(.0009),np.log(.0034))); put(o,a,bubble(R,.12,1.6,.0003),.24*r.random()**1.3+.03); put(o,a-.001,tick(1500,8000,.8,(seed,9,i)),.05*r.random())
    return o
def gulp(seed=0,n=6,dur=.72,f=1.,end=True): # bursts that hurry (3 to 9 a second), each a clutch of big rising bubbles and a suck of air, then one deep pocket
    o=np.zeros(int((dur+1.3)*SR)); r=rng(seed); a=np.cumsum(1/np.linspace(3.2,9.5,n)); a=(a-a[0])/(a[-1]-a[0]+1e-9)*dur
    for i,q in enumerate(a):
        k=.6+.4*(i+1)/n; b=chirp((150+22*i)*f*r.uniform(.94,1.06),(420+50*i)*f,.20,att=.007,curve=.9,late=.05); put(o,q,b,1.1*k); m=int(.045*SR); t=np.arange(m)/SR; s=tvf(r.normal(size=m+800),lambda T,F: np.exp(-.5*(np.log2(np.maximum(F,5)/(300*4**np.clip(T/.03,0,1)))/.45)**2))[:m]; put(o,q-.0+.004,s*np.sin(np.pi*t/.045)**2,.5*k)
        for j in range(r.integers(8,17)): R=r.uniform(.004,.014)/f; put(o,q+abs(r.normal())*.05,bubble(R,r.uniform(1.,2.6),1.8,.001),.16*k*r.random()*(R/.01)**.6)
    if end: put(o,dur+.10,chirp(112*f,300*f,.42,att=.012,curve=1.1,late=.09),1.7); put(o,dur+.13,chirp(215*f,390*f,.2,att=.008),.5)
    return o
def splash(seed=0,size=1.,dur=1.8,air=1.): # stereo: slap, sheet of torn water, crown falling back, bubble cloud, shove of low water
    z=rng(seed); t=np.arange(int(dur*SR))/SR; k=size; o=np.zeros((len(t),2))
    n=specnoise(0,dur,[(60,-14),(200,-4),(700,0),(2500,-4),(9000,-12),(16000,-22)],(seed,1),.5,3,.15); n=n/np.abs(n).max(); e=sm(t/.004)*np.exp(-t/(.075*k))+.22*sm(t/.05)*np.exp(-t/(.28*k)); o+=n*e[:,None]*1.3
    b=bubbles(0,dur-.6,lambda q:26000*np.exp(-q/(.16*k))+2600*np.exp(-q/(.45*k)),.4,[(0,min(22,9*k)),(.35,min(9,9*k)),(.9,3.5)],2.9,(seed,2),beta=1.4,xi=.5,rise=.5,spread=1.5,dmp=1.4,flutter=.2); m=min(len(b),len(o)); o[:m]+=b[:m]/np.abs(b).max()*1.1
    d=bubbles(.12,dur-.6,lambda q:900*np.exp(-((q-.12-.35*k)/(.26*k))**2),.3,2.6,3.2,(seed,3),spread=1.6,beta=5,flutter=.3); m=min(len(d),len(o)-int(.12*SR)); o[int(.12*SR):][:m]+=d[:m]/np.abs(d).max()*.5*air
    f=66/k**.3; w=f*t-.18*f*t*t/.3*np.minimum(1,.3/np.maximum(t,.01)); o+=(np.sin(TAU*w)*np.exp(-t/(.075*k**.6))*sm(t/.003)*.55+np.sin(TAU*2.02*w)*np.exp(-t/(.05*k**.6))*sm(t/.002)*.42+np.sin(TAU*3.05*w)*np.exp(-t/(.04*k**.6))*.25)[:,None]; return edges(o,.0008,.2)
def lever(seed=0): # handle creak is separate; clunk at 0: metal arm, china tank, chain, flapper leaving its seat
    o=np.zeros(int(1.3*SR)); r=rng(seed); put(o,0,tick(900,7000,2.5,(seed,1)),1.); put(o,0,modal([417,871,1493,2236,3718,5120],[.13,.11,.08,.06,.05,.035],[.5,.7,.6,.45,.3,.15],seed=seed),.55); put(o,.001,modal([181,263,421,688,1015],[.26,.22,.17,.12,.08],[1,.55,.6,.35,.2],seed=seed+1),.75)
    put(o,.034,tick(1100,6000,2,(seed,2)),.4); put(o,.034,modal([388,915,1660,2480],[.1,.08,.05,.04],[.5,.5,.35,.2],seed=seed+2),.4)                       # the arm bounces once
    for i,q in enumerate(.055+np.sort(r.random(15))**.8*.27): f=r.uniform(2300,4300); put(o,q,modal([f,f*1.63,f*2.41],[.035,.025,.016],[1,.6,.35],seed=seed+10+i),.085*r.random()+.02)
    q=.12; n=int(.3*SR); t=np.arange(n)/SR; put(o,q,np.sin(TAU*(58*t+4.5*(1-np.exp(-t/.03))*.35))*np.exp(-t/.055)*sm(t/.004),1.25); put(o,q+.004,tick(120,700,14,(seed,4)),.5); put(o,q+.03,chirp(215,470,.2,att=.006),.75); put(o,q+.10,chirp(330,610,.12,att=.004),.3); return o
def creak(dur=.12,seed=0): # stick-slip of a dry pivot
    r=rng(seed); o=np.zeros(int((dur+.08)*SR)); q=0.; i=0
    while q<dur: put(o,q,modal([930,1710,2950,4420],[.012,.01,.007,.005],[.5,1,.7,.4],seed=seed+i),r.uniform(.4,1)*np.sin(np.pi*q/dur)**.7); q+=r.uniform(.006,.012)*(1.3-.6*q/dur); i+=1
    return o
def coupling(seed,hard=1.): # a ring of the slide going by: tick, a short hollow knock, a lick of water
    r=rng(seed); o=np.zeros(int(.45*SR)); j=r.uniform(.94,1.07); put(o,0,tick(1800,11000,1.6,(seed,1)),.8*hard); put(o,0,modal([318*j,612*j,955*j,2010,3330],[.085,.07,.05,.03,.022],[1,.7,.45,.3,.2],seed=seed),.55*hard); put(o,.013,tick(1300,7000,2.6,(seed,2)),.35*hard)
    for i in range(26): R=np.exp(r.uniform(np.log(.0005),np.log(.0032))); put(o,abs(r.normal())*.04+.004,bubble(R,.1,1.7,.0002),.22*r.random()**2)
    return o
def thud(f,t60,seed=0,harm=(1,.32,.3,.1),bend=.35): # low hit that small speakers can still read through its 2nd and 3rd harmonics
    t=np.arange(int(t60*1.2*SR))/SR; p=TAU*np.cumsum(f*(1+bend*np.exp(-t/.03)))/SR; return sum(a*np.sin((i+1)*p)*np.exp(-6.91*t/(t60/(1+.6*i))) for i,a in enumerate(harm))*sm(t/.002)*np.minimum(1,(t[-1]-t)/.02)+np.pad(tick(90,900,9,(seed,5)),(0,len(t)))[:len(t)]*.5
def lip(seed): # soft: water folding over a chipped ring
    r=rng(seed); o=np.zeros(int(.7*SR)); put(o,0,tick(500,3200,3.5,(seed,1)),.16)
    for i in range(20): R=np.exp(r.uniform(np.log(.0012),np.log(.0075))); put(o,.01+abs(r.normal())*.1,bubble(R,.25,1.5,.0004),.3*r.random()**2*(R/.004)**.4)
    return o
def root(seed): # a curtain of fine roots brushing past the ears
    r=rng(seed); o=np.zeros(int(.8*SR))
    for i in range(38): q=np.clip(r.normal(.3,.13),0,.7); lo=r.uniform(1500,4200); put(o,q,tick(lo,lo*1.9,r.uniform(4,16),(seed,i),2.)*r.random()**1.5,.8)
    t=np.arange(int(.6*SR))/SR; put(o,.05,bp(rng((seed,99)).normal(size=len(t)),130,420)*np.sin(np.pi*t/.6)**2*(1+.6*slow(len(t),9,(seed,98))),.7); return o
# ---------------------------------------------------------------- birds: whistled FM, no samples
def syl(f,dur,att=.25,trem=0.,h2=.05,seed=0,breath=0.): # f: list of pitches glided through; soft-edged
    n=int(dur*SR); t=np.arange(n)/n; k=np.linspace(0,1,len(f)); fr=np.exp(np.interp(t,k,np.log(f))); fr=gaussian_filter1d(fr,n*.085,mode='nearest'); p=TAU*np.cumsum(fr)/SR; e=np.sin(np.pi*np.clip(t,0,1)**(.55 if att<.2 else .85))**1.2; e=e*(1+trem*np.sin(TAU*31*t*dur)); y=(np.sin(p)+h2*np.sin(2*p))*e
    return y+breath*bp(rng(seed).normal(size=n),f[0]*.7,f[0]*1.4)*e if breath else y
def thrush(seed,phr=5,low=1.): # rising and falling liquid pairs, like a robin at first light; low<1: a blackbird on a chimney at dusk, deeper and slower
    r=rng(seed); o=np.zeros(int((phr*1.3+.6)*SR)); q=0.
    for i in range(phr): # each phrase picks its own handful of shapes: slurs, held whistles, quick shakes, a squeaky tail
        a=r.uniform(1750,2650)*low
        for j in range(r.integers(2,5)):
            k=r.choice(5,p=[.28,.24,.2,.18,.10]); w=a*r.uniform(.88,1.2); d=r.uniform(.07,.2)/low**1.4; z=r.uniform(1.06,1.35)
            if k==0: b=[w,w*z,w*z*.97]
            elif k==1: b=[w*z,w*1.02,w]
            elif k==2: b=[w,w*1.015,w*.99]; d*=1.3
            elif k==3: d=r.uniform(.12,.24); t=np.linspace(0,1,24); b=list(w*(1+.075*np.sin(TAU*r.uniform(17,26)*d*t))*(1+.1*t))
            else: b=[w*1.9,w*2.3,w*1.7]; d*=.6
            put(o,q,syl(b,d,trem=.10*(k!=2),h2=.04),r.uniform(.45,1)*(.35 if k==4 else 1)); q+=d+r.uniform(.008,.05)
        q+=r.uniform(.12,.34)
    return o[:int((q+.3)*SR)]
def sparrow(seed):
    r=rng(seed); m=r.integers(2,5); o=np.zeros(int(1.2*SR)); q=0
    for i in range(m): f=r.uniform(3300,4300); put(o,q,syl([f,f*1.28,f*.9],r.uniform(.05,.085),h2=.16,trem=.3),r.uniform(.6,1)); q+=r.uniform(.15,.26)
    return o
def drip(r=.0037,seed=0,xi=.1,tail=1): # one drop: a nearly silent tap, then its bubble
    o=np.zeros(int(.7*SR)); put(o,0,tick(2500,9000,.7,(seed,1)),.05); put(o,.006,bubble(r,xi,1.,.0006),1.)
    if tail: put(o,.071,bubble(r*.46,xi,1.2,.0004),.16)
    return o
# ---------------------------------------------------------------- the street, heard from the drain below it
def step(seed,iron=False,soft=1.): # one footfall on paving: heel, then sole; on a grating the bars answer
    r=rng(seed); o=np.zeros(int(1.0*SR)); j=r.uniform(.9,1.12); put(o,0,modal([92*j,168*j,305*j],[.085,.06,.04],[1,.6,.3],seed=seed,att=.0012),.75); put(o,0,tick(260,1500,5,(seed,1)),.5*soft); put(o,.0005,tick(1700,5200,1.1,(seed,2)),.22*soft)
    n=int(.075*SR); q=np.arange(n)/n; put(o,.062+r.random()*.02,bp(r.normal(size=n),700,3600,1)*np.sin(np.pi*q)**1.5,.055*soft); put(o,.098+r.random()*.02,tick(200,1300,7,(seed,3)),.28)
    if iron:
        for q,g in((0,1.),(.052+r.random()*.01,.55),(.118,.22)): put(o,q,modal([318*j,563*j,741*j,1187*j,1622*j,2410*j,3390*j],[.42,.36,.30,.22,.17,.11,.07],[.6,1,.8,.6,.4,.25,.12],seed=(seed,int(q*1e3))),.42*g); put(o,q,tick(900,4200,2.4,(seed,8,int(q*1e3))),.3*g)
    return o
def steps(seed,n=6,tempo=1.82,on=3): # somebody walks over us; footfall number `on` lands on the grating (None: only pavement). -> (time of that footfall, mono)
    r=rng(seed); o=np.zeros(int((n/tempo+1.4)*SR)); t=.05; at=0.; m=n/2 if on is None else on
    for i in range(n):
        if i==on: at=t
        put(o,t,step((seed,i),i==on,r.uniform(.8,1.1)),(1. if i==on else .62)*10**(-abs(i-m)*3.2/20)*r.uniform(.85,1.1)); t+=1/tempo*(1+.02*r.normal()+(.018 if i%2 else -.018))
    return at,o
def car(seed,dur=5.,v=9.5,h=3.4): # tyres on damp asphalt, a small engine behind them, two axles over the iron. Passes at dur/2; mono
    n=int(dur*SR); t=np.arange(n)/SR-dur/2; r=rng(seed); d=np.hypot(h,v*t); g=(h/d); dop=1+v*(v*t)/d/343*-1; x=specnoise(0,dur,[(70,-9),(180,-3),(420,-1),(850,0),(1300,-2),(2600,-11),(6000,-24),(12000,-40)],(seed,1),.35,5,.9)[:n].mean(1); x/=np.sqrt((x**2).mean()); x=tvf(x,lambda T,f: lpH(f,900+9000*(h/np.hypot(h,v*(T-dur/2)))**1.6,1.2))
    f=np.interp(t,[-dur/2,0,dur/2],[54,57,55])*dop*(1+.004*slow(n,3,(seed,2))); p=np.cumsum(f)/SR; e=sum(a*np.sin(TAU*k*p+k) for k,a in((1,.5),(2,1.),(3,.45),(4,.55),(6,.3),(8,.16),(10,.08)))*(1+.25*slow(n,18,(seed,3))); o=x*g**1.25*.30+e*g**1.1*.11
    for q in(-.125,.135): i=.0+dur/2+q; put(o,i,modal([64,118,203,342,611],[.16,.13,.11,.09,.06],[1,.8,.5,.35,.2],seed=(seed,int(q*1e3)),att=.002),.55); put(o,i,tick(200,1800,9,(seed,5,int(q*1e3))),.35); put(o,i+.018,modal([447,803,1290,2077],[.12,.1,.07,.05],[.6,.5,.3,.15],seed=(seed,9)),.16)
    return edges(o,.4,.5)
def bikebell(seed,f=1864.7,rings=(0,.50)): # thumb lever, a toothed wheel, a striker shaking inside a steel dome
    r=rng(seed); o=np.zeros(int(2.6*SR))
    for j,q in enumerate(rings):
        q=q+r.normal()*.01
        for i in range(9 if j else 8): put(o,q+i/23.5+r.normal()*.0016,modal([f*(1+.0004*r.normal()),f*1.0037,f*2.37,f*2.39,f*4.12,f*6.1],[1.15,1.0,.55,.5,.25,.12],[1,.7,.5,.32,.22,.1],seed=(seed,j,i),att=.0006),(.16 if i else .24)*r.uniform(.55,1.)); put(o,q+i/23.5,tick(2500,9000,.6,(seed,j,i)),.02)
    return o
def freewheel(seed,dur=3.2,hz=15.): # a coasting bicycle: pawls clicking over the ratchet, slowing a little
    r=rng(seed); o=np.zeros(int((dur+.2)*SR)); q=.02
    while q<dur: u=q/dur; put(o,q,modal([2350*r.uniform(.99,1.01),3720,5480],[.012,.009,.006],[1,.6,.35],seed=int(q*1e4)),(np.sin(np.pi*u)**1.6)*r.uniform(.6,1)); q+=1/(hz*(1.08-.22*u))*(1+.03*r.normal())
    return o
# ---------------------------------------------------------------- the estuary at sunrise
def curlew(seed,n=2,f=1.,bubble_=False): # a low held whistle that breaks upward: cur-LEE. Later birds run on into the bubbling trill
    r=rng(seed); o=np.zeros(int((n*.95+(2.4 if bubble_ else .5))*SR)); q=0.
    for i in range(n):
        k=f*r.uniform(.985,1.015); d=r.uniform(.58,.70); x=syl([930*k,955*k,985*k,1040*k,1330*k,1900*k,2130*k,1980*k],d,att=.25,h2=.10,seed=(seed,i),breath=.045); m=len(x); u=np.arange(m)/m; put(o,q,x*(.55+.6*sm((u-.45)/.3)),r.uniform(.85,1)); q+=d+r.uniform(.16,.26)
    if bubble_:
        g=.17
        for i in range(12): k=f*(1+.012*i-.0016*i*i); put(o,q,syl([1240*k,1500*k,1960*k,1820*k],g*.86,h2=.10,trem=.1,seed=(seed,50+i)),.9*np.sin(np.pi*(i+1.2)/13.5)**.6); q+=g; g=max(.095,g*.94)
    return o[:int((q+.25)*SR)]
def gull(seed,n=3): # far off: a hoarse falling cry, harmonics through a wide open bill
    r=rng(seed); o=np.zeros(int((n*.75+.4)*SR)); q=0.
    for i in range(n):
        d=r.uniform(.34,.48)*(1.25 if i==0 else 1); m=int(d*SR); u=np.arange(m)/m; f=np.exp(np.interp(u,[0,.18,.5,1],np.log(np.array([720,1080,960,760])*r.uniform(.97,1.03)))); f=f*(1+.012*slow(m,45,(seed,i))); p=TAU*np.cumsum(f)/SR; y=sum(a*np.sin(k*p+k) for k,a in((1,.6),(2,1.),(3,.75),(4,.35),(5,.2),(6,.1)))*(1+.25*np.sin(TAU*np.cumsum(58+20*u)/SR)); put(o,q,y*np.sin(np.pi*u**.7)**1.1,.30*(1-.1*i)); q+=d+r.uniform(.12,.22)
    return lp(hp(o,600),4200,2)
def warbler(seed,dur=2.6): # a reed warbler: chips and churrs said two and three times over, at a walking pace
    r=rng(seed); o=np.zeros(int((dur+.4)*SR)); q=0.
    while q<dur:
        k=r.integers(4); w=r.uniform(.9,1.12); d=(.055,.075,.06,.09)[k]; b=([3300*w,2700*w],[2100*w,2250*w,2050*w],[4300*w,5200*w,4100*w],[2600*w,2500*w])[k]
        for _ in range(r.integers(2,4)): x=syl(b,d,h2=.22,trem=.0); m=len(x); x=x*(1+(.8*np.sin(TAU*(92,120,0,74)[k]*np.arange(m)/SR) if k!=2 else 0)); put(o,q,x,r.uniform(.5,1)*(1,.8,.35,.9)[k]*np.sin(np.pi*np.clip((q+.15)/(dur+.3),0,1))**.5); q+=d+r.uniform(.045,.075)
        q+=r.uniform(.01,.06)
    return o
def reeds(dur,seed,gust): # dry leaves sliding over each other: thousands of short scratches, thicker in each gust(t). stereo
    r=rng(seed); n=int(dur*SR); t=np.arange(n)/SR; g=np.arange(0,dur,.005); R=40+1500*np.clip(gust(g),0,2)**2; c=np.concatenate([[0],np.cumsum(R)*.005]); k=r.poisson(c[-1]); T=np.interp(r.random(k)*c[-1],c,np.append(g,dur)); o=np.zeros((n+SR//4,2)); s=r.integers(0,14,k); A=r.random(k)**3; P=r.random(k)
    for j in range(14): # fourteen kinds of leaf
        f=r.uniform(1700,6500); d=r.uniform(.006,.035); m=int(d*4*SR); q=np.arange(m)/SR; h=bp(rng((seed,j)).normal(size=m),f,f*1.8,1)*np.sin(np.pi*np.minimum(1,q/d/1.2))**.5*np.exp(-q/d); z=s==j; i=(T[z]*SR).astype(int)
        for ch,w in((0,np.cos(P[z]*np.pi/2)),(1,np.sin(P[z]*np.pi/2))): y=ss.oaconvolve(np.bincount(np.minimum(i,n-1),A[z]*w,n),h); o[:len(y),ch]+=y[:len(o)]
    b=specnoise(0,dur,[(700,-20),(1800,-8),(3600,-2),(6500,0),(11000,-9),(16000,-20)],(seed,99),.4,3,.1)[:n]; return edges(o[:n]/(np.abs(o).max()+1e-9)+b*(np.clip(np.interp(t,g,gust(g)),0,2)**1.7)[:,None]*1.6,.5,.4)
# ---------------------------------------------------------------- small things of the house and the works
def foam(seed,dur,rate): # soap film: bubbles too light to ring, each one a tiny dry snap; stereo, everywhere round the head
    r=rng(seed); n=int((dur+.1)*SR); o=np.zeros((n,2)); g=np.arange(0,dur,.002); R=np.maximum(ctl(rate,g),0); c=np.concatenate([[0],np.cumsum(R)*.002]); k=r.poisson(c[-1])
    for i,q in enumerate(np.interp(r.random(k)*c[-1],c,np.append(g,dur))):
        f=np.exp(r.uniform(np.log(2200),np.log(8500))); m=int(.012*SR); u=np.arange(m)/SR; x=np.sin(TAU*f*(1-6*u)*u+r.random()*6)*np.exp(-u/.0011)+.6*bp(r.normal(size=m),f*.6,min(f*2,20000),1)*np.exp(-u/.0005); a=r.random()**2.5; z=r.uniform(-1,1); j=int(q*SR); h=min(m,n-j); o[j:j+h]+=(x*a)[:h,None]*np.array([np.cos((z+1)*np.pi/4),np.sin((z+1)*np.pi/4)])
    return o
def groan(dur,seed,f0=46.25,path=((0,.7),(.35,1.),(.62,1.35),(1,.8)),modes=None): # steel bars nearly as long as a room, shaken by the current: grip, slip, grip, through the bar's own modes
    r=rng(seed); n=int(dur*SR); u=np.arange(n)/n; k=n//240+2; w=np.interp(np.arange(n)/240,np.arange(k),slow(k,2.5,(seed,1),200)); f=f0*np.interp(u,*zip(*path))*(1+.05*w); p=np.cumsum(f)/SR; i=np.flatnonzero(np.diff(np.floor(p+.12*np.interp(np.arange(n)/240,np.arange(k),slow(k,9,(seed,2),200))))>0); y=np.zeros(n); y[i]=r.uniform(.55,1.,len(i))*np.sin(np.pi*u[i])**1.3; y=lp(y,1900,1)
    M=modes or [(f0*2,1.),(f0*3,.9),(f0*4,.75),(f0*5.01,.55),(f0*7.03,.5),(f0*9.05,.3),(f0*12.1,.2),(f0*16.2,.12)]; h=modal([a for a,_ in M],[min(1.6,130/a+.25) for a,_ in M],[b for _,b in M],seed=seed,jit=.002); o=ss.oaconvolve(y,h)[:n]+.25*ss.oaconvolve(y*np.clip(w,0,2),modal([a*1.31 for a,_ in M[2:]],[.2]*len(M[2:]),[b for _,b in M[2:]],seed=seed+1))[:n]; return edges(o,.25,.5)
