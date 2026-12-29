"""Instruments. Nothing here is a bare oscillator: ensembles are 8-16 players who each drift, breathe and enter by themselves; glass, china and iron are banks of
measured-like inharmonic partials, every partial split into a slightly mistuned pair (as in any real, imperfect vessel) that beats across the stereo field and dies at its own rate."""
from .engine import *
NN={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def hz(s): return 440*2**((NN[s[0]]+s.count('#')-s[1:].count('b')+12*(int(s[-1])+1)-69)/12) if isinstance(s,str) else float(s)
pan2=lambda x,p: x[:,None]*np.array([np.cos((np.clip(p,-1,1)+1)*np.pi/4),np.sin((np.clip(p,-1,1)+1)*np.pi/4)])
def saw(f): # band-limited by polyBLEP; f = Hz per sample array
    d=f/SR; p=np.cumsum(d)%1; y=2*p-1; a=p<d; u=p[a]/d[a]; y[a]-=u+u-u*u-1; b=p>1-d; u=(p[b]-1)/d[b]; y[b]-=u*u+u+u+1; return y
# ---------------------------------------------------------------- ensembles
def ens(note,t0,t1,seed,v=12,att=.6,rel=.9,det=7.,vib=11.,wid=.7,pan=0.,to=None,trem=0.,kind='str',swell=None,spread=.05):
    """one section on one note -> stereo from t0 to t1+rel. det/vib in cents; to = pitch it slides to; kind 'cho' adds the wander and the scoop of singers. Hands and throats move at 200 Hz, only the string itself runs at audio rate."""
    f0=hz(note); T=t1-t0+rel; n=int(T*SR); K=240; k=n//K+2; t=np.arange(k)*K/SR; R=SR/K; r=rng((seed,1)); o=np.zeros((n,2)); up=lambda y: np.interp(np.arange(n)/K,np.arange(k),y); sing=kind=='cho'
    for i in range(v):
        W=lambda h,j: slow(k,h,(seed,i,j),R); q=abs(r.normal())*spread*(1.6 if sing else 1); a=att*r.uniform(.75,1.35); vr=r.uniform(4.6,6.1)*(1+.05*W(.4,1)); vd=vib*r.uniform(.5,1.5)*sm((t-.25-r.random()*.5)/.9)
        c=r.normal()*det+.55*det*W(.35,2)+(5*W(6.,3)+3*W(14.,4) if sing else 1.6*W(5.,3))+vd*np.sin(TAU*np.cumsum(vr)/R+r.random()*6)
        if sing: c=c-r.uniform(25,75)*np.exp(-np.clip(t-q,0,9)/r.uniform(.05,.12))                       # voices find the note from just below
        if to: c=c+1200*np.log2(hz(to)/f0)*np.clip((t-.04*r.normal())/(t1-t0),0,1)**1.4
        e=sm((t-q)/a)*sm((T-t-abs(r.normal())*.12*rel)/rel)*np.maximum(.2,1+.13*W(1.3,5)+(.05*W(9.,6) if sing else 0))
        if trem: e=e*(.45+.55*np.clip(np.sin(TAU*np.cumsum(trem*(1+.06*W(2.,7)))/R+r.random()*6)*1.5,-1,1)**2)
        if swell is not None: e=e*db(ctl(swell,t0+t))
        o+=pan2(saw(up(f0*2**(c/1200)).astype(float))*up(e),pan+r.uniform(-wid,wid))
    return o/np.sqrt(v)
_BODY=None
def wood(x): # the instruments' bodies: a few dozen fixed resonances, the same for every note, so the timbre changes as the pitch moves
    global _BODY
    if _BODY is None:
        r=rng(1701); n=int(.09*SR); t=np.arange(n)/SR; h=np.zeros((n,2))
        for c in(0,1):
            for f in np.exp(r.uniform(np.log(190),np.log(5200),46)): h[:,c]+=np.sin(TAU*f*t+r.random()*6)*np.exp(-t*f*TAU/2/r.uniform(9,24))*(f/600)**-.25*r.uniform(.3,1)
        h/=np.sqrt((h**2).sum(0)); _BODY=h
    return x*.62+conv(x,_BODY)[:len(x)]*.62
# vowels as centre, level, bandwidth of five resonances: small throats (women) and large ones (men)
_V=dict(hi=(((325,0,60),(700,-14,70),(2700,-33,170),(3800,-38,180),(4950,-50,200)),((450,0,75),(800,-9,85),(2830,-24,130),(3800,-25,150),(4950,-46,200)),((800,0,95),(1150,-5,105),(2900,-26,150),(3900,-22,170),(4950,-44,220))),
        lo=(((350,0,55),(600,-17,70),(2700,-20,130),(2900,-18,140),(3300,-30,160)),((400,0,55),(800,-9,85),(2600,-14,120),(2800,-14,130),(3100,-28,150)),((650,0,90),(1080,-5,100),(2650,-9,140),(2900,-10,150),(3250,-24,160))))
def throat(f,vow,reg='hi',body=1.,broad=1.7): # gain curve(s): vow 0=oo .5=oh 1=ah, a number or a column of them
    u=np.clip(np.asarray(vow,float),0,1)*2; A,B,C=(np.array(x,float) for x in _V[reg]); G=0.
    for i in range(5):
        c,g,b=[A[i,j]*np.clip(1-u,0,1)+B[i,j]*(1-np.abs(u-1))+C[i,j]*np.clip(u-1,0,1) for j in range(3)]; G=G+db(g)/np.sqrt(1+((f-c*body)/(b*broad))**2)
    return G*np.sqrt(np.maximum(f,60)/300)*lpH(f,5200,1.5)+.012*lpH(f,1200,1)
def padsyn(parts,dur,seed,bw=11.,floor=.25,corr=.25):
    """a sound painted as a spectrum: every partial (Hz, level) is a narrow hump of random-phase bins, bw cents wide, which is what a very large, very quiet ensemble looks like"""
    n=sf.next_fast_len(int(dur*SR),True); f=np.arange(n//2+1)*SR/n; A=np.zeros(len(f)); d=SR/n
    for q,a in parts:
        if not 20<q<18000 or a<=0: continue
        s=q*(2**(bw/1200)-1)+floor; i0=max(1,int((q-4.5*s)/d)); i1=min(len(f)-1,int((q+4.5*s)/d)+2); A[i0:i1]+=a*np.exp(-.5*((f[i0:i1]-q)/s)**2)/np.sqrt(s)
    r=rng(seed); z=[r.normal(size=len(f))+1j*r.normal(size=len(f)) for _ in range(3)]; a,b=np.sqrt(corr),np.sqrt(1-corr); y=np.stack([sf.irfft(A*(a*z[0]+b*z[c]),n,workers=W) for c in(1,2)],1)[:int(dur*SR)]; return y/(np.sqrt((y**2).mean())+1e-12)*.1
def warm(notes,dur,seed,tilt=1.5,top=1400.,odd=.0,bw=11.,**k): # a soft bowed or blown chord: harmonics falling by tilt, rounded off above `top`
    P=[]
    for q in notes:
        n,g=q if isinstance(q,tuple) else (q,1.); f=hz(n)
        for h in range(1,33):
            if h*f>9000: break
            P.append((h*f*2**(rng((seed,h)).normal()*1.2/1200),g*h**-tilt*(1-odd*(h%2==0))*float(lpH(h*f,top,1.3))))
    return padsyn(P,dur,seed,bw,**k)
def choirpad(notes,dur,seed,vow=.5,bw=15.,**k): # the back rows of a big choir
    P=[]
    for n in notes:
        f=hz(n); reg='lo' if f<250 else 'hi'
        for h in range(1,40):
            if h*f>6500: break
            P.append((h*f,h**-.8*float(throat(h*f,vow,reg))))
    return padsyn(P,dur,seed,bw,**k)
def horn(note,t0,t1,seed,g=1.,v=6,att=.28,rel=.7,**k): # round brass: the harder it is blown the more overtones it has
    x=ens(note,t0,t1,seed,v=v,att=att,rel=rel,det=5,vib=5,wid=.35,**k); T=t1-t0; e=lambda t: np.clip(sm(t/(att*1.2))*sm((T+rel-t)/rel),0,1); return tvf(x,lambda t,f: lpH(f,260+1250*g*e(t)**1.3,1.5)*bell(f,430,1.6,5)*bell(f,1180,2.,3)*hpH(f,70))*1.5
# ---------------------------------------------------------------- struck and stroked things
WINE=((1,1,1),(2.32,.36,.50),(4.25,.20,.27),(6.63,.10,.16),(9.38,.045,.10))                  # ratio, level, share of the ring time: the rim modes of a wine glass
BAR=((1,1,1),(2.756,.33,.52),(5.404,.17,.28),(8.933,.07,.15),(13.34,.03,.09))                 # free crystal bar
IRON=((.5,.22,1.15),(1,1,1),(1.189,.42,.75),(1.503,.24,.6),(2.0,.40,.62),(2.83,.46,.40),(4.07,.22,.24),(5.42,.26,.17),(8.77,.12,.08))   # cast ring of a pipe hub: the ring series 1 2.83 5.42 8.77 with a bell's hum, tierce and quint between
CHINA=((1,1,1),(1.52,.55,.8),(2.09,.62,.62),(2.87,.40,.5),(3.76,.30,.38),(4.81,.17,.28),(6.05,.10,.2),(7.6,.05,.14))   # thin glazed china
def struck(note,seed,T=3.,modes=WINE,v=.5,split=.0011,az=0.,bend=None,hard=1.,dur=None,att=.0012):
    """one blow. v 0..1 also hardens the tone. bend: (cents before, cents after, seconds): the slide of a thing we rush past"""
    f0=hz(note); r=rng(seed); dur=dur or min(T*1.25,9); n=int(dur*SR); t=np.arange(n)/SR; o=np.zeros((n,2)); w=None
    if bend: c=bend[0]+(bend[1]-bend[0])*sm(.5+t/bend[2]); w=np.cumsum(2**(c/1200))/SR
    for q,a,s in modes:
        f=f0*q
        if f>17500: break
        a=a*np.exp(-(q-1)*.35*(1-v)/max(hard,.2))
        for j,sg in enumerate((-1,1)): # the pair
            fj=f*(1+sg*split*r.uniform(.4,1.4)); y=np.sin(TAU*fj*(t if w is None else w)+r.random()*6)*np.exp(-6.91*t/(T*s*r.uniform(.82,1.15)))*a*r.uniform(.7,1); o+=pan2(y,np.sin(az)*.75+sg*.38)
    k=tick(1800,9500,.9,(seed,3)); m=min(n,len(k)); o[:m]+=pan2(k[:m],np.sin(az))*.10*v*hard
    if modes is IRON: k=tick(420,3600,3.2,(seed,4)); m=min(n,len(k)); o[:m]+=pan2(k[:m],np.sin(az))*.55*v*hard      # iron is a knock first, then a note
    return o*np.minimum(1,t/att)[:,None]*np.minimum(1,(dur-t)/.03)[:,None]
def bowed(note,dur,seed,v=7,det=3.,att=.9,rel=.9,az=0.,wid=.7,turn=1.5,grit=1.,bend=None): # wet fingers on the rims of several glasses: nearly pure, but each one turns, grabs and slips
    f0=hz(note); n=int(dur*SR); K=240; k=n//K+2; t=np.arange(k)*K/SR; R=SR/K; up=lambda y: np.interp(np.arange(n)/K,np.arange(k),y); o=np.zeros((n,2)); r=rng((seed,1)); z=rng((seed,2)).normal(size=n+4000)
    for i in range(v):
        W=lambda h,j: slow(k,h,(seed,i,j),R); c=r.normal()*det+det*.7*W(.3,1)+(ctl(bend,t) if bend is not None else 0); ph=TAU*np.cumsum(up(f0*2**(c/1200)))/SR+r.random()*6; tr=turn*r.uniform(.75,1.3)
        e=sm((t-abs(r.normal())*.2*att)/(att*r.uniform(.8,1.3)))*sm((dur-t)/rel)*np.maximum(.08,1+.30*np.sin(TAU*np.cumsum(tr*(1+.1*W(.3,2)))/R*2+r.random()*6)+.22*W(1.1,3)); e=up(e)
        fr=sos(np.roll(z,i*523)[:n],'band',(f0*.985,f0*1.015),1)*5*grit; y=(np.sin(ph)+.13*np.sin(2*ph+1)+.05*np.sin(3*ph+2)+.018*np.sin(4*ph)+fr*.22)*e; o+=pan2(y,np.sin(az)*.7+r.uniform(-wid,wid))
    h=bp(z[:n],2600,np.clip(f0*9,4200,9000),1)*.012*grit; o+=pan2(h*up(sm(t/att)*sm((dur-t)/rel)*np.maximum(0,1+.8*slow(k,7,(seed,99),R))),0); return o/np.sqrt(v)
def pluck(note,seed,v=.5,T=3.2,pos=.19,pan=0.,dur=None): # harp: plucked nearer the middle, two strings, high partials gone first
    f=hz(note); r=rng(seed); dur=dur or min(T*1.1,3.4); n=int(dur*SR); t=np.arange(n)/SR; y=np.zeros((n,2))
    for h in range(1,24):
        fh=h*f*np.sqrt(1+1.1e-4*h*h)
        if fh>8500: break
        a=np.abs(np.sin(np.pi*h*pos))/h**1.15*np.exp(-fh/(1900+5200*v)); d=np.exp(-6.91*t/(T/(1+fh/850)))
        for s in(-1,1): y+=pan2(a*np.sin(TAU*fh*2**(s*r.uniform(.6,1.8)/1200)*t+r.random()*.7)*d,pan+s*.12)
    m=int(.03*SR); y[:m]+=pan2(bp(r.normal(size=m),300,2600)*np.exp(-t[:m]/.004),pan)*.10*v; return y*np.minimum(1,t/.0015)[:,None]*np.minimum(1,(dur-t)/.05)[:,None]*v
def piano(note,seed,v=.5,pan=0.,dur=5.): # felt upright: soft hammer, three strings, two-stage decay
    f=hz(note); r=rng(seed); n=int(dur*SR); q=np.arange(n)/SR; y=np.zeros((n,2)); B=3.2e-4
    for k in range(1,15):
        fk=k*f*np.sqrt(1+B*k*k)
        if fk>9000: break
        a=k**-1.0*np.exp(-fk/(900+1700*v))*(.25+abs(np.sin(np.pi*k/7.6))); T=5.5/(1+fk/900)
        for d in (-.35,0,.42): y+=pan2(a*np.sin(TAU*fk*2**(d*r.uniform(.7,1.3)/1200)*q+r.random()*.5)*(.72*np.exp(-6.9*q/(T*.45))+.28*np.exp(-6.9*q/(T*1.6))),pan+d*.5)
    y*=np.minimum(1,q/.004)[:,None]; m=int(.09*SR); y[:m]+=pan2(lp(r.normal(size=m),420)*np.exp(-q[:m]/.018)*.7*v,pan); return y*sm((dur-q)/.6)[:,None]*v*.45
def spic(note,seed,v=.5,pan=0.,ln=.16): # short bow, a small section
    f=hz(note); r=rng(seed); n=int((ln+.25)*SR); q=np.arange(n)/SR; o=np.zeros((n,2))
    for i in range(6): d=int(abs(r.normal())*.006*SR); x=np.roll(saw(np.full(n,f*2**(r.normal()*7/1200))),d); e=sm((q-d/SR)/.011)*np.exp(-q/ln*1.5*r.uniform(.8,1.2)); o+=pan2(x*e,pan+r.uniform(-.25,.25))
    o=tvf(o/2.4,lambda T,F: lpH(F,320+2100*v*np.exp(-T/(ln*.55)),1.5)); o+=pan2(bp(r.normal(size=n),900,4200)*np.exp(-q/.012)*.09,pan); return o*sm((q[-1]-q)/.03)[:,None]*v
def drum(seed,v=.6,f=61.,T=1.): # big skin drum
    n=int(1.2*T*SR); q=np.arange(n)/SR; y=sum(a*np.sin(TAU*f*m*(q+.012*(1-np.exp(-q/.02))))*np.exp(-6.9*q/(D*T)) for m,a,D in((1,1,.75),(1.59,.45,.42),(2.14,.28,.3),(2.65,.18,.22),(3.6,.10,.15))); y+=lp(rng(seed).normal(size=n),650)*np.exp(-q/.012)*1.2*v; return pan2(y*sm(q/.002)*sm((q[-1]-q)/.1),0)*v*1.4
def heart(f,seed,v=.6): # two soft pushes, felt more than heard; overtones let a phone find them
    n=int(1.1*SR); o=np.zeros(n); 
    for q,g,T in((0,1.,.42),(.27,.62,.30)):
        m=int(T*1.4*SR); t=np.arange(m)/SR; p=TAU*np.cumsum(f*(1+.25*np.exp(-t/.05)))/SR; y=(np.sin(p)+.42*np.sin(2*p+.3)+.24*np.sin(3*p+.5)+.08*np.sin(4*p))*sm(t/.028)*np.exp(-6.9*t/T)*sm((t[-1]-t)/.05); i=int(q*SR); o[i:i+m]+=y[:n-i]*g
    return pan2(o,0)*v*1.4
# ---------------------------------------------------------------- swarms: thousands of tiny tuned things
def swarm(t0,t1,rate,notes,seed,rise=(.002,.006),fall=(.012,.07),beta=4.,az=0.,spread=2.6,lean=None,kind='spark',flutter=.6,cents=7):
    """Poisson field of grains whose pitches come from `notes`. rate per second (control). lean(t) 0..1 favours the upper notes. kind 'spark' = soft sine grain, 'bub' = damped rising bubble, 'ping' = tiny glass"""
    r=rng(seed); g=np.arange(t0,t1,.002); R=np.maximum(ctl(rate,g),0)*np.exp(flutter*slow(len(g),5.,(seed,1),500)-flutter**2/2); cum=np.concatenate([[0],np.cumsum(R)*.002]); n=r.poisson(cum[-1]); T=np.sort(np.interp(r.random(n)*cum[-1],cum,np.append(g,t1))); F=np.array(sorted(hz(x) for x in notes)); m=len(F)
    u=r.random(n); L=ctl(lean,T) if lean is not None else .5; j=np.clip((u**np.exp(1.6*(.5-L))*m).astype(int),0,m-1); s=r.integers(0,4,n); A=r.random(n)**beta*(F[0]/F[j])**.35; th=ctl(az,T)+ctl(spread,T)*(r.random(n)*2-1); gl,gr,dl,bk=ears(th); N=int((t1-t0)*SR); pad=int(.5*SR); M=sf.next_fast_len(N+pad,True); i=(T-t0)*SR; S=np.zeros((2,M//2+1),complex)
    for a in range(m):
        for b in range(4):
            q=(j==a)&(s==b)
            if not q.any(): continue
            f=F[a]*2**(r.normal()*cents/1200)
            if kind=='bub': k=bubble(3.26/f,.010+.016*b,.6,.0006)
            elif kind=='ping': D=.12+.09*b; x=np.arange(int(D*1.3*SR))/SR; k=(np.sin(TAU*f*x)*np.exp(-6.9*x/D)+.3*np.sin(TAU*f*2.32*x)*np.exp(-6.9*x/D/.5))*np.minimum(1,x/.0012)*np.minimum(1,(x[-1]-x)/.01)
            else: ra=np.interp(b/3,(0,1),rise); fa=np.interp(b/3,(0,1),fall); x=np.arange(int((ra+fa*5)*SR))/SR; k=np.sin(TAU*f*x*(1+.004*b))*np.sin(np.pi/2*np.minimum(1,x/ra))**2*np.exp(-np.maximum(x-ra,0)/fa)
            K=sf.rfft(k[:pad],M)
            for c,gn,sg in((0,gl,1),(1,gr,-1)): p=np.clip((i[q]+np.maximum(sg*dl[q],0)*SR).astype(int),0,M-1); S[c]+=sf.rfft(np.bincount(p,A[q]*gn[q]*(1-.4*bk[q]),M),workers=W)*K
    return sf.irfft(S,M,axis=1,workers=W).T[:N+int(.4*SR)]
# ---------------------------------------------------------------- the crossing
def membrane(seed,tones,size=1.,lead=1.,hold=0.,late=0.,open_=1.):
    """The one sound every threshold shares. -> (offset of sample 0 from the crossing in s, stereo body, stereo opening, both on the same clock)
    a deep breath drawn IN (it grows, narrows and darkens toward the skin), the skin of water trembles faster as it stretches, a wet pop, then air.
    tones: notes of the world behind it, heard backwards in the breath and forwards in the opening. hold: silence between breath and pop. late: silence between pop and opening."""
    r=rng(seed); L=1.25*lead; pre=L+hold; dur=pre+late+2.6; n=int(dur*SR); t=np.arange(n)/SR-pre; o=np.zeros((n,2)); op=np.zeros((n,2)); u=np.clip((t+pre)/L,0,1); br=t<-hold; e=u**3.2*np.where(br,1,np.exp(-np.maximum(t+hold,0)/.012)); wd=(1-.85*u)[:,None]
    z=rng((seed,1)).normal(size=(n,2)); x=tvf(z,lambda T,f: (lambda v: np.exp(-.5*(np.log2(np.maximum(f,5)/(900*(150/900)**v))/(1.05-.35*v))**2))(np.clip(T/L,0,1))); mid=x.mean(1,keepdims=True); o+=(mid+(x-mid)*wd)*e[:,None]*1.0                 # breath, falling from 900 to 150 Hz while it swells
    f=46+16*u**2; sub=np.sin(TAU*np.cumsum(f)/SR); o+=(sub*e*.33+.16*np.sin(2*TAU*np.cumsum(f)/SR)*e)[:,None]
    for k,q in enumerate(tones): fq=hz(q); d=1.4 if fq<500 else 1.; o+=pan2(sum(np.sin(TAU*fq*(1+s*.0016)*t+r.random()*6) for s in(-1,.3,1))*u**(4.5*d)*np.where(br,1,np.exp(-np.maximum(t+hold,0)/.02)),(-1)**k*.6)*.030/(1+fq/2500)      # the next world, backwards
    a=np.clip((t+hold+.42*lead)/(.42*lead),0,1); fw=11+19*a**1.5; w=np.sin(TAU*np.cumsum(fw)/SR); sk=a**1.3*np.where(br,1,np.exp(-np.maximum(t+hold,0)/.009)); y=np.sin(TAU*np.cumsum(118+58*a+9*w)/SR)*(.55+.45*w)+.5*np.sin(TAU*np.cumsum(244+120*a+22*w)/SR)*(.5+.5*w)+.8*bp(z[:,0],380,1500)*np.clip(w,0,1)**2; o+=(y*sk*.17)[:,None]*np.array([1,.86])              # the tremble
    def put(b,q,s,g=1.,p=0.): i=int((q+pre)*SR); s=pan2(s,p) if s.ndim==1 else s; m=min(len(s),n-i); b[i:i+m]+=s[:m]*g
    # pop: the film lets go (a snap), the pocket behind it rings upward, rags of the skin fall off
    q=np.arange(int(.32*SR))/SR; fp=(175+330*np.clip(q/.075,0,1)**.8)/size**.35; ph=TAU*np.cumsum(fp)/SR; put(o,0,(np.sin(ph)+.22*np.sin(2*ph+.5))*np.exp(-q/.042)*sm(q/.0035)*sm((q[-1]-q)/.02),.95); put(o,-.001,tick(900,6500,1.6,(seed,2)),.42); put(o,.004,tick(220,1200,9,(seed,3)),.55); put(o,.0,np.sin(TAU*(64*q-55*q*q))*np.exp(-q/.055)*sm(q/.003),.7*size)
    for i in range(3 if late else int(16+10*size)): rr=np.exp(r.uniform(np.log(.0008),np.log(.0052))); put(o,.03+r.exponential(.012 if late else .085),bubble(rr,r.uniform(.1,.5),1.5,.0004),.20*r.random()**1.8,r.uniform(-.9,.9))
    # opening: the pressure leaves the ears, a wide sigh of new air and the first glint of the new key
    k=int((dur-pre-late)*SR); q=np.arange(k)/SR; s=tvf(rng((seed,4)).normal(size=(k,2)),lambda T,f:(lambda v: np.exp(-.5*(np.log2(np.maximum(f,5)/(700+3900*v))/1.15)**2))(np.clip(T/.28,0,1)*np.exp(-T/1.5))); put(op,late+.004,s*(sm(q/.05)*np.exp(-q/.38)*sm((q[-1]-q)/.2))[:,None],.55*open_)
    for i,nn in enumerate(tones): put(op,late+.03+.045*i+abs(r.normal())*.01,struck(nn,(seed,20+i),2.,WINE,.35,az=(-1)**i*.9,att=.012,dur=2.2),.055*open_)
    return -pre,o,op
