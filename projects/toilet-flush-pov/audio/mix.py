"""Renders the whole film's sound:  python audio/mix.py [--only bowl,pvc]   -> audio/film.wav (with music), audio/film_nomusic.wav, audio/music.wav, audio/report.json
--only re-renders just those scenes and takes the rest from audio/.cache (scenes: bowl trap pvc stack clay trunk plant uv dawn doors score).
Real places first: every scene is built from what truly sounds there (water on china, plastic, iron, clay and brick; the street through a grating; a blower; a ballast; birds), the wonder is in how clean, near and in tune it is.
Every layer is set by its own loudness in LUFS (loud part, 0.4 s window), so the numbers below read like faders.
Buses: air (what ears hear above water; closes to a murmur when the `sub` track rises), wat (heard through water), top (body hits and hero sounds, never filtered), and one send per room."""
import sys, os, json, pickle, time; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[os.path.dirname(H)]
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from audio.engine import *; from audio import foley as F, voices as V, score; from audio.cues import Clock, FPS
PI=np.pi; OUT=os.environ.get('AUDIO_OUT',H)     # where the wavs and the scene cache go
class Desk:
    """collects clips; scenes run in separate processes and hand their clips back"""
    def __init__(d,c,seed): d.c=c; d.clips=[]; d.s=seed*1000
    def sd(d): d.s+=1; return d.s
    def add(d,bus,t0,x,lufs=None,how=90,az=None,env=None,**sends):
        if az is not None: x=place(x if x.ndim==1 else x.mean(1),az)
        elif x.ndim==1: x=x[:,None].repeat(2,1)
        if lufs is not None: x=lv(x,lufs,how)
        if env is not None: x=shape(x,t0,env)
        x=x.astype(np.float32); d.clips.append((bus,t0,x,0.)); [d.send(k,t0,x,g) for k,g in sends.items()]; return x
    def send(d,k,t0,x,g): # a room. 'brick' is two of them: the trunk's until the vaults open, then the hall's
        if not k.startswith('brick'): d.clips.append(('@'+k,t0,x.astype(np.float32),g)); return
        h=d.c.t('hall'); w=sm((t0+np.arange(len(x))/SR-h+.25)/1.1)[:,None]
        for r,v in(('trunk',np.sqrt(1-w)),('hall',np.sqrt(w))): d.clips.append(('@'+r+k[5:],t0,(x*v).astype(np.float32),g)) if v.max()>.01 else None
    def hit(d,bus,t0,x,lufs,fat=0,cap=.42,az=None,thin=0,**k): # thin: the room gets the hit without its lowest octaves, or big bubbles hum on in a long hall; cap: soft ceiling, so a sharp click spends its energy as body instead of tripping the limiter
        x=drive(x,fat) if fat else x; x=place(x if x.ndim==1 else x.mean(1),az) if az is not None else x; x=lv(x,lufs,'max'); x=cap*np.tanh(x/cap)
        if thin: y=hp(x if x.ndim==2 else x[:,None].repeat(2,1),thin); [d.send(r,t0,y,g+2) for r,g in k.items()]; k={}
        return d.add(bus,t0,x,**k)
    def whoosh(d,bus,tp,rise,fall,lo,hi,lufs,sends={},**k): t0,x=whoosh(tp,rise,fall,lo,hi,d.sd(),**k); x=lv(x,lufs,'max'); d.add(bus,t0,.5*np.tanh(x/.5),**sends)
    def bub(d,bus,t0,t1,rate,a,b,g,lufs,env=None,fin=.05,fout=.25,post=None,sends={},**k): # a bubble field with soft ends
        x=bubbles(t0,t1,rate,a,b,g,d.sd(),**k); n=int((t1-t0)*SR)+int(min(fout*1.5,.55)*SR); x=edges(x[:n],fin,fout); x=post(x) if post else x; return d.add(bus,t0,x,lufs,env=env,**sends)
    def noise(d,bus,t0,t1,bands,lufs,env=None,fin=.05,fout=.2,post=None,sends={},**k): x=edges(specnoise(t0,t1,bands,d.sd(),**k),fin,fout); x=post(x) if post else x; return d.add(bus,t0,x,lufs,env=env,**sends)
    def lap(d,bus,t,lufs,az,size=1.,**sends): # one small wave folding against something
        r=rng(d.sd()); o=np.zeros(int(1.1*SR)); n=int(.5*SR); q=np.arange(n)/SR; F.put(o,.0,bp(r.normal(size=n),170,900,1)*np.sin(PI*np.clip(q/.42,0,1))**2*(1+.5*slow(n,14,d.sd())),.16)
        for i in range(int(r.integers(9,20)*size)): R=np.exp(r.uniform(np.log(.0016),np.log(.0075*size**.4))); F.put(o,abs(.2+r.normal()*.09),bubble(R,r.uniform(.1,.5),1.3,.0008),.5*r.random()**2.2*(R/.004)**.5)
        d.add(bus,t-.2,o,lufs,'max',az=az,**sends)
def light(d,bus,t,notes,lufs,up=.45,down=.9,az=0.,**sends): # light arriving: a breath of high air with a few bowed glasses in it, no attack at all
    T=up+down; g=grid(t-up,t+down); e=np.where(g<t,sm((g-t+up)/up),np.exp(-(g-t)/(down*.33)))*sm((t+down-g)/.1); x=specnoise(t-up,t+down,[(1800,-16),(4200,-4),(8000,0),(14000,-9)],d.sd(),.3,3,.1)[:len(g)]*1.1; y=sum(V.bowed(n,T,d.sd(),v=5,att=up*.7,rel=down*.6)[:len(g)]*.16/(1+.4*i) for i,n in enumerate(notes)); m=min(len(x),len(y)); d.add(bus,t-up,(place((x[:m]).mean(1),az)*.5+x[:m]*.6+y[:m])*e[:m,None],lufs,'max',**sends)
at_s=lambda c,s: c.st['pipes']+np.interp(s,np.maximum.accumulate(np.nan_to_num(c.tr['s'][c.takes['pipes']:c.takes['trunk']])),np.arange(c.takes['trunk']-c.takes['pipes']))/FPS
BROWN=[(28,-8),(45,0),(90,-2),(180,-8),(400,-24),(1200,-50)]
# ================================================================ scenes
def bowl(d):
    c=d.c; q=c.t; dr,pl,sf,lev,rim,si,tip,gu,P=[q(k) for k in('drop','plop','surface','lever','rim','siphon','tip','gulp')]+[c.st['pipes']]
    # a tiled room in the afternoon: fan in the ceiling (behind us, we look down), glass between us and the birds
    d.noise('air',0,P+.6,[(40,-6),(125,-3),(500,-12),(2000,-25),(8000,-42)],-48,mod=.1,corr=.5,fin=.12,fout=.6)
    t=grid(0,P+.6); w=1+.004*slow(len(t),.4,d.sd()); ph=TAU*np.cumsum(w)/SR; hum=sum(a*np.sin(k*ph+k) for k,a in((120,1.),(240,.5),(360,.22),(480,.12),(187,.25),(374,.10)))*(1+.10*slow(len(t),2.2,d.sd())); d.add('air',0,edges(hum,.12,.6),-52,az=2.7,bath=-3)
    d.noise('air',0,P+.6,[(120,-14),(300,-3),(700,0),(1800,-6),(5000,-22),(12000,-44)],-43.5,mod=.1,rate=2,corr=.6,fin=.12,fout=.6,sends=dict(bath=-6))
    for i,(tt,f) in enumerate([(.10,F.thrush(11,3)),(sf+1.9,F.sparrow(12)),(sf+3.1,F.thrush(13,2))]): d.add('air',tt,lp(hp(f,1200),2900,2),-50-(i%2)*2,'max',az=1.25,bath=2)
    for e_ in c.all('bowl_drip'): d.hit('air',e_['t'],F.drip(.0024,1),-37,az=e_.get('az',.4),bowl=-1,bath=-6)                        # says "toilet bowl" before anything moves
    a,b=.10,dr-.11; d.noise('air',a,b,[(200,lambda t:-8-10*(t-a)/(b-a)),(700,0),(1800,lambda t:-16+14*(t-a)/(b-a)),(4500,lambda t:-34+16*(t-a)/(b-a)),(12000,-50)],-41,env=[(a,-16),(b-.1,0),(b,-9)],fin=.2,fout=.07,mod=.15,corr=.1,sends=dict(bath=-9)) # the held breath
    t=grid(dr,pl+.004); u=(t-dr)/(pl-dr); x=tvf(rng(d.sd()).normal(size=(len(t),2)),lambda T,f:(lambda v:np.exp(-.5*(np.log2(np.maximum(f,5)/(190+2100*v**1.6))/1.05)**2))(np.clip((T-dr)/(pl-dr),0,1)),dr)*(u**2.3*(1+.35*slow(len(t),13,d.sd())))[:,None]; d.add('air',dr,edges(width(x,.8),.02,.045),-28.5,'max',bath=-12)
    # PLOP: dry and with its tile echo, kept clear of the under-water filter so the whole note is heard
    d.hit('top',pl,F.plop(3),-12.5,1.3,.6,az=.0,bathT=-5,bowlT=-6); d.hit('top',pl+.004,F.thud(58,.35,d.sd()),-23)
    d.bub('wat',pl+.05,sf+.35,[(pl,11000),(pl+.4,2600),(sf-.3,380),(sf+.35,120)],.7,[(pl,12),(sf,4.5)],2.3,-19,env=[(pl+.05,0),(pl+.5,-3),(sf,-11)],xi=.9,rise=.7,spread=PI,beta=2,flutter=.3)
    d.noise('wat',pl+.06,sf+.2,[(40,-3),(90,0),(220,-5),(500,-14),(1500,-34)],-27,mod=.4,corr=.8,fout=.15); d.hit('wat',pl+.42,F.chirp(170,310,.24,att=.01),-24,az=.5); d.hit('wat',pl+.71,F.chirp(230,420,.18,att=.008),-28,az=-.6)
    # up: water runs off the ears, then almost nothing
    d.hit('air',sf,F.splash(d.sd(),.42,1.2),-24,bowl=-6,bath=-8); d.noise('air',sf,sf+1.1,[(500,-20),(1500,-9),(4000,0),(9000,-2),(16000,-9)],-33,env=[(sf,0),(sf+.25,-6),(sf+1.1,-32)],fin=.01,fout=.3,rate=5,mod=.6,corr=.05)
    d.bub('air',sf+.2,rim+.5,[(sf,240),(sf+1.4,40),(lev-1.6,9),(lev-.3,4),(rim+.5,60)],1.,6,1.9,-43,beta=6,xi=.2,spread=2.2,sends=dict(bowl=0,bath=-6))
    r=rng(5); x=sf+.75; i=0
    while x<lev-1.7: k=(x-sf)/(lev-sf); d.lap('air',x,-38.5-9*k+r.uniform(-1.5,1.5),(-1)**i*r.uniform(.5,1.5),1.1-.4*k,bowl=-3,bath=-8); x+=r.uniform(.62,1.02)*(1+1.1*k); i+=1     # the lagoon settles, and settles, until only drips are left
    for i,e_ in enumerate(c.all('drip')): d.hit('air',e_['t'],F.drip((.0031,.0026,.0036)[i%3],60+i,.06),-37.5,az=e_.get('az',0),bowl=0,bath=0)                                                       # one drop in a tiled room, and its echo
    # the lever
    laz=c.all('lever')[0].get('az',.35); d.hit('air',lev-.135,F.creak(.115,d.sd()),-33,az=laz,bath=-5); d.hit('air',lev,F.lever(2),-15.5,az=laz,bath=-4,bowl=-9); d.hit('top',lev+.12,F.thud(57,.4,d.sd()),-24)
    e=gu+.35; d.noise('air',lev+.17,e,[(50,-7),(130,0),(330,-1),(800,-10),(2000,-25),(7000,-52)],-28.5,env=[(lev+.17,-16),(lev+.7,0),(rim+1.6,-2),(si,-6),(e,-10)],mod=.5,rate=2,corr=.6,fin=.1,sends=dict(bath=-8))     # tank emptying, through china
    d.bub('air',lev+.2,e,9000,.8,16,2.9,-31,env=[(lev+.2,-12),(lev+.8,0),(si,-5),(e,-10)],beta=1.6,az=laz,spread=.5,post=lambda x:lp(x,850),sends=dict(bath=-7))
    # sheets of water: two rim outlets fixed to the bowl, so they circle our head faster and faster as we are carried round
    hd=lambda t: c.at('az',t); up=[(rim-.05,-22),(rim+.35,-12.5),(rim+1.6,-10.5),(si,-7),(tip-.4,0),(gu,1.5),(e,-4)]
    for k,(a0,L) in enumerate(((.8,-19.5),(.8+PI,-21))): d.bub('air',rim-.05,e,[(rim-.05,3000),(rim+.4,14000),(e,22000)],.2,4,4.1,L,env=up,az=lambda t,a0=a0:a0+hd(t),spread=.5,beta=1.8,alpha=1.35,rear=3600.,fin=.03,sends=dict(bowl=-7,bath=-13))
    n=specnoise(rim,e,[(300,-16),(900,-6),(2600,0),(6000,-3),(13000,-14)],d.sd(),.55,4,.05); t=grid(rim,rim+len(n)/SR); n=comb(n,2*(c.at('gap',t)*.5+.004)/343,.6); pan=.55+.35*np.sin(hd(t)*1.); d.add('air',rim,edges(n*np.stack([1-pan,pan],1)*1.4,.3,.3),-24,env=up,bowl=-8)     # the wall beside us
    d.bub('air',rim+.6,e,[(rim+.6,1500),(si,6000),(e,9000)],.4,8,3.2,-19,env=[(rim+.6,-22),(si,-11),(tip,0),(e,0)],az=lambda t:-1.1-.5*np.sin(hd(t)),spread=1.1,beta=2,sends=dict(bowl=-7,bath=-14))
    d.noise('air',rim,e,BROWN,-21,env=[(rim,-22),(si,-13),(si+1.6,-1),(tip,0),(e,1)],mod=.8,rate=2.2,corr=.9)
    # siphon: +15 dB in a second and a half, with a throat note that climbs as the funnel opens
    th=lambda x: tvf(x,lambda T,f: bell(f,150*3.4**np.clip((T-si)/(gu-si),0,1.1),2.6,9),si-.4)
    d.bub('air',si-.4,e,[(si-.4,4000),(si+1.2,20000),(e,26000)],.5,[(si,10),(tip,24)],3.,-13.5,env=[(si-.4,-24),(si+.1,-15),(si+1.5,-1.5),(tip,0),(gu,1.5),(e,-3)],beta=1.3,alpha=1.3,xi=.8,rise=.45,az=lambda t:.35*np.sin(hd(t)),spread=1.2,post=th,sends=dict(bowl=-9,bath=-15))
    a=np.linspace(rim,gu,4000); h=hd(a)
    for k in range(1,12): # a breath of air each time the big jet passes the right ear
        if PI*(2*k-1)+.2<h.max(): tp=float(np.interp(TAU*k-.8+PI/2-.35,h,a)); s=np.clip((tp-rim)/(gu-rim),0,1); d.whoosh('air',tp,.62-.4*s,.24-.13*s,420,2600+2600*s,-26+6*s,az=(-.6,2.9),sends=dict(bowl=-8)) if tp<gu-.1 else None
    d.hit('top',gu,F.gulp(4,4,.30,.92),-14.5,trapT=-6)
def trap(d): # under water, inside glazed china: a hollow vessel, and our own weight
    c=d.c; q=c.t; gu,cr,pv=q('gulp'),q('crest'),q('pvc_in'); a=gu+.08; e=pv+.12
    d.noise('top',a,e,[(26,-10),(42,0),(66,-1),(110,-12),(260,-36)],-25,mod=.8,rate=2.5,corr=1.,fin=.2,fout=.25,env=[(a,-4),(cr-.1,0),(cr+.1,-10),(cr+.45,0),(pv,1),(e,-12)])       # felt in the body, mono; gone for a moment over the crest
    d.noise('wat',a,e,[(70,-7),(200,0),(480,1),(1100,-15),(3000,-36)],-29,mod=.7,rate=3,corr=.8,fin=.08,fout=.12,env=[(a,0),(cr,-7),(cr+.5,0),(e,-1)],sends=dict(trap=-6))
    d.bub('wat',a,e,[(a,2600),(cr,700),(cr+.5,2400),(e,1700)],1.2,[(a,16),(cr,12),(e,9)],2.1,-23.5,xi=1.3,rise=.8,spread=2.4,beta=1.8,dmp=1.3,flutter=.6,fout=.1,sends=dict(trap=-6))
    # the vessel: china sounded by the water rushing through it. Short, hollow, a little sour; and a thin glint of its glaze
    n=int((e-a)*SR); z=rng(d.sd()).normal(size=(n,2))*(1+.8*slow(n,7,d.sd()))[:,None]; bank=lambda fs,T,g,sd: np.stack([F.modal([f*k for f in fs],T,g,seed=sd) for k in(1,1.011)],1)
    ch=conv(z,bank([246,386,652,988,1138,1710,2395,3320],[.24,.22,.17,.13,.12,.08,.06,.04],[.9,1,.9,.6,.55,.35,.22,.12],4))[:n]; gz=conv(z,bank([2349,3322,4186,5274,6645],[.30,.26,.22,.18,.14],[.5,.8,1,.6,.35],5))[:n]; y=lv(ch,-22)+lv(gz,-36)
    t=grid(a,e)[:n]; L=np.interp(t,[a,cr,e],[.34,.20,.09]); y=comb(y,2*L/343*(1+.03*slow(n,1.2,d.sd())),.42,3)       # the length of bore still ahead of us, so the vowel of the pipe closes as we go
    d.add('top',a,edges(y,.1,.12),-25.5,env=[(a,-3),(cr-.05,2),(cr+.4,2),(e,2)],trapT=-3)
    r=rng(44)
    for i,s in enumerate((.035,.13,.215,.30,.375,.455,.535,.62)): # the wall, touched along the bends: a dull cup, a ring under water
        t_=at_s(c,s)
        if t_<e: x=V.struck((370,392,440,494,415,370,466,523)[i]*r.uniform(.99,1.01),d.sd(),.62,V.CHINA,.32,split=.003,az=(-1)**i*.7,dur=.8); d.add('top',t_,x,-26,'max',trapT=0); d.hit('top',t_,lp(F.thud(108-4*i,.2,d.sd(),(1,.4,.2)),900),-26,trapT=-6)
    n=int(.9*SR); x=rng(d.sd()).normal(size=n); x=reson(x,246,7)+.45*reson(x,738,10)+.2*reson(x,1230,12); d.add('air',cr-.2,x*np.sin(PI*np.arange(n)/n)**2,-25,'max',az=.0,trap=-3); d.bub('air',cr-.1,cr+.55,900,.8,6,2.4,-31,spread=2.,beta=4,sends=dict(trap=-2))     # weightless: a pocket of hollow air
def pvc(d): # the waterslide: bright water in a plastic tube, and a house at supper time on the other side of the wall
    c=d.c; q=c.t; pv,lip,wf=q('pvc_in'),q('lip'),q('shower'); e=lip+.60; S0=lambda t:np.clip(.60+.40*c.at('speed',t)/1.33,.78,1.7); med=float(np.median(S0(np.arange(pv,lip,.05)))); S=lambda t:np.clip(S0(t)/med,.65,1.6); lat=lambda t:c.at('lat',t); az=lambda t: np.clip(lat(t)/8,-1,1)*1.15; R=dict(pvc=-8); J=np.array(c.joints+[c.lay.zone['stack'][0]+.05])
    lit=[k['t'] for k in c.all('light')]; glow=lambda t: np.clip(sum(np.exp(-((t-x-.05)/np.where(t<x,.24,.40))**2) for x in lit) if lit else 0*t,0,1)       # 0..1: how much light is on us
    d.hit('air',pv+.01,F.splash(d.sd(),.5,1.3),-20,pvc=-4)
    g=grid(pv,e+.3); X=np.zeros((len(g),2)); s_=np.interp(g,c.ft,np.nan_to_num(c.tr['s']))
    def put(x,L): x=lv(x,L)[:len(X)]; X[:len(x)]+=x
    put(bubbles(pv,e,lambda t:15000*S(t)**1.5,.2,3.5,3.6,d.sd(),alpha=1.2,beta=2,az=lambda t:.5*az(t),spread=1.7,flutter=.5),-19.5); put(bubbles(pv,e,lambda t:4200*S(t),.5,9,3.0,d.sd(),beta=2.2,az=az,spread=1.,flutter=.6),-20)
    n=specnoise(pv,e,[(700,-18),(1800,-5),(4000,0),(8000,-5),(15000,-17)],d.sd(),.7,5,.08); put(n*(S(g[:len(n)])**2*db(5*glow(g[:len(n)])))[:,None],-25.5); X=edges(X,.03,.06)
    # the tube. Three things say plastic pipe: the near wall's comb, sweeping as we bank; the air column to the next joint, a note that climbs and falls back at each one; the cross modes of a 100 mm bore
    gap=soft(c.at('gap',g),.025); near=comb(X,2*gap/343,.55); nx=J[np.minimum(np.searchsorted(J,s_),len(J)-1)]; L=soft(np.clip(nx-s_,.02,1.2)+.12,.012); lo=lp(X,2600); tube=comb(lo,2*L/343,.62,5)-lo; ring=sum(reson(X,f,k)*a for f,k,a in((2010,15,1.),(3330,17,.7),(4180,19,.5)))
    y=lv(near,-20)+lv(tube,-22.5)+lv(ring,-27); up=[(pv,-3),(pv+1.,0),(wf-1,0),(wf,1),(lip,2.5)]; ln=soft(np.minimum(np.abs(lat(g)),8)/8*4.2-2.0,.09); d.add('air',pv,y,-19,env=lambda t: ctl(up,t)+np.interp(t,g[:len(ln)],ln)+4*np.log2(S(t)),**R)
    hum=conv(rng(d.sd()).normal(size=(len(g),2)),np.stack([F.modal([112*k,168*k,337*k,505*k,843*k],[.5,.42,.3,.22,.15],[.7,1,.8,.5,.3],seed=6) for k in(1,1.007)],1))[:len(g)]; d.add('air',pv,edges(hum*(1+.4*slow(len(g),2.5,d.sd()))[:,None],.5,.05),-30,env=lambda t:6*np.log2(S(t)),pvc=-6)      # air moved along by the water, the low hoot of a long drain
    d.noise('air',pv-.02,e,BROWN,-34,env=lambda t:10*np.log2(S(t))+ctl([(pv,-6),(pv+.8,0),(lip,2)],t),mod=.7,rate=2.4,corr=.95,fin=.2,fout=.04)
    # patches of light: no sound of their own, only everything opening for a moment, and a few bowed glasses with no beginning (E, B, F sharp: at home in every chord of the slide)
    for i,k in enumerate(c.all('light')): t=k['t']; near_=min([abs(t-x) for x in lit if x!=t] or [9]); d.light('air',t,(('B5','F#6'),('E6','B6'),('F#5','B5'),('E6','F#6'))[i%4],-25,min(.5,.8*near_+.1),1.1,az=k.get('az',(-1)**i*.7),pvc=-3)
    r=rng(17)
    for i,k in enumerate(c.all('hanger')): # a strap round the pipe, a joist across the light: the wall is dead there for a hand's breadth
        t=k['t']; z=(-1)**i*r.uniform(.2,.6)
        if t<lip-.05: x=np.zeros(int(.25*SR)); F.put(x,0,F.modal([171*r.uniform(.95,1.05),402,690],[.05,.04,.03],[1,.6,.3],seed=i),.6); F.put(x,0,F.tick(700,3200,2.,d.sd()),.3); d.add('air',t,x,-31+r.uniform(-2,1.5),'max',az=z,pvc=-3); d.whoosh('air',t+.02,.09,.06,900,5200,-30+r.uniform(-2,1),az=(z,PI*np.sign(z)),sends=R)
    T_=[k['t'] for k in c.all('pvc_joint')]
    for i,t in enumerate(T_): # couplings: tick, hollow knock, a lick of water, gone behind
        v=float(S(np.array([t]))[0]); d.hit('air',t,F.coupling(d.sd()),-23.5+(i%3==1)*1.+3*np.log2(v),2.,.32,az=(-1)**i*.35,pvc=-1); d.whoosh('air',t+.035,.17/v,.09/v,900,6500,-24.5+4*np.log2(v),az=(0,PI),sends=R)
    g2=np.arange(pv,lip,.01); l=np.abs(lat(g2)); th=max(1.2,.45*float(np.percentile(l,97))); k=0; prev=pv
    while k<len(g2): # one long body whoosh per bend, thrown to the outside
        if l[k]<=th: k+=1; continue
        m=k
        while m<len(g2) and l[m]>th: m+=1
        t=g2[(k+m)//2]; w=(m-k)*.01; sg=np.sign(lat(g2[[(k+m)//2]])[0]); 
        if w>.08 and t-prev>.5: d.whoosh('air',t+.05,min(.22+w*.5,.7),min(.16+w*.25,.4),260,3400,-19.5,az=(sg*.5,sg*2.3),body=1.1,sends=R); prev=t
        k=m+1
    # the house, through the plastic: a gas burner breathing under the water heater, the drum of a washing machine turning over
    wall=lambda x:lp(hp(x,34),420,2)
    for e_ in c.all('heater'): t=e_['t']; d.noise('air',max(pv,t-1.6),min(lip,t+1.6),[(40,-6),(70,-1),(130,0),(260,-5),(600,-16)],-27,env=lambda x,t=t:-14*np.clip(np.abs(x-t)/1.6,0,1)**1.5,mod=1.1,rate=4,corr=.6,fin=.4,fout=.4,sends=dict(pvc=-8)); d.hit('air',t-.12,wall(np.pad(F.tick(60,420,60,d.sd()),(0,4000))),-26,az=e_.get('az',-1.2),pvc=-6)
    for e_ in c.all('laundry'):
        t=e_['t']; a,b=max(pv,t-2.2),min(lip,t+2.); h=grid(a,b); w=.5+.5*np.sin(TAU*.92*(h-t)); x=(np.sin(TAU*49.4*h+.5*np.sin(TAU*.92*h))+.6*np.sin(TAU*98.8*h+1)+.35*np.sin(TAU*148.2*h+2)+.2*np.sin(TAU*247*h))*(.35+.65*w)+2.2*lp(rng(d.sd()).normal(size=len(h)),260,1)*w**3; d.add('air',a,edges(x,.6,.6),-31,az=e_.get('az',1.2),env=lambda x,t=t:-12*np.clip(np.abs(x-t)/2.,0,1)**1.5,pvc=-8)
        for k in range(-2,3): d.hit('air',t+k/.92,wall(F.thud(74,.22,d.sd(),(1,.7,.35))),-30-2*abs(k),az=e_.get('az',1.2),pvc=-6) if a<t+k/.92<b else None
    # the shower: a far hiss in another pipe, nearer, then warm water on our heads; and its foam, which only fizzes and snaps
    a=max(pv+.2,wf-2.); saz=c.all('shower')[0].get('az',1.1); W_=lambda t: np.clip((t-a)/(wf-a),0,1); d.noise('air',a,wf+.02,[(120,-10),(400,-2),(1200,0),(3000,lambda t:-26+22*W_(t)**2),(9000,lambda t:-55+50*W_(t)**2)],-23,env=[(a,-20),(wf-.7,-9),(wf,0)],fin=.3,fout=.03,mod=.5,rate=6,post=lambda x:width(x,.4),sends=dict(pvc=-1))
    d.hit('top',wf,F.splash(d.sd(),1.0,1.6).mean(1),-11,1.8,.55,az=saz,pvcT=-5); d.bub('air',wf-.03,wf+1.3,[(wf-.03,30000),(wf+.1,56000),(wf+.7,30000),(wf+1.3,6000)],.2,2.4,4.0,-12.5,env=[(wf,0),(wf+.6,-2.5),(wf+1.3,-22)],az=lambda t:saz+np.clip((t-wf)/.8,0,1)*1.6,spread=.8,alpha=1.3,beta=2,fin=.02,fout=.3,rear=3000,sends=R); d.bub('air',wf,wf+1.,3200,1.,12,2.4,-20,env=[(wf,0),(wf+1.,-14)],az=saz,spread=1.,sends=R); d.noise('air',wf,wf+1.1,BROWN,-22,env=[(wf,0),(wf+1.1,-20)],mod=.8,fin=.02,fout=.3)
    m=min(lip-wf-.1,5.); d.add('air',wf+.12,F.foam(d.sd(),m,[(0,520),(.8,300),(m*.6,90),(m,20)]),-25,env=[(wf+.1,0),(wf+m*.6,-6),(wf+m,-16)],pvc=-6); d.bub('air',wf+.1,wf+.1+m*.8,[(wf,5000),(wf+m*.8,400)],.13,.6,2.2,-30,env=[(wf,0),(wf+m*.8,-14)],alpha=1.2,beta=2,spread=PI,fout=.5)
GLINT=('C#6','D#6','G#6','C7','D#7','E7','G#7')
def stack(d): # three storeys of cast iron
    c=d.c; q=c.t; lip,sl,cl=q('lip'),q('slam'),q('clay_in'); a=lip+.10; g=lambda k:[(a,-11),(a+.35*(sl-a),-9+k),(a+.7*(sl-a),-5.5),(sl-.03,0)]; u=lambda t:np.clip((t-a)/(sl-a),0,1)
    t=grid(lip+.42,lip+1.07); x=(np.sin(TAU*31*t)+.45*np.sin(TAU*62*t+.7)+.22*np.sin(TAU*93*t))*np.sin(PI*(t-t[0])/(t[-1]-t[0]))**2; d.add('top',lip+.42,x,-27,'max')                                                                  # the floor goes
    d.bub('air',a,sl+.1,lambda t:7000+34000*u(t)**1.4,.22,3.,3.9,-18.5,env=g(.9),alpha=1.3,beta=1.8,spread=PI,rear=4200,fin=.25,fout=.12,sends=dict(stack=-7)); d.bub('air',a,sl+.1,lambda t:900+2600*u(t),1.4,11,2.6,-22,env=g(1.),beta=2.3,spread=PI,xi=.3,fin=.25,fout=.1,sends=dict(stack=-6))      # a ring of water tearing down the wall all round us
    d.noise('air',a,sl+.06,[(80,-9),(220,0),(480,-1),(1200,-7),(4000,-16),(12000,-30)],-18.5,env=[(a,-11),(a+.4*(sl-a),-7),(sl-.6,-2),(sl,1.)],mod=.9,rate=3,corr=.08,fin=.3,fout=.05,sends=dict(stack=-14)); d.noise('air',a,sl+.06,BROWN,-21,env=g(1.),mod=.9,rate=2,corr=.95,fin=.3,fout=.05,sends=dict(stack=-14))                    # wind past both ears
    s=lambda t:np.interp(t,c.ft,np.nan_to_num(c.tr['s'])); T=grid(a,sl+.02); L=np.clip(c.lay.zone['base'][0]+.2-s(T),.12,7); n=lp(specnoise(a,sl+.02,[(40,0),(300,0),(900,-8),(2500,-24)],d.sd(),.6,3,.6),1200); n=comb(n,4*soft(L,.03)/343,-.86,14)-n; d.add('air',a,edges(n[:len(T)],.4,.02),-20,env=g(1.),stack=-6)     # quarter-wave of the shaft left below us: its note climbs all the way down
    sk=conv(rng(d.sd()).normal(size=(len(T),2)),np.stack([F.modal([300*k,449*k,640*k,848*k,1150*k,1696*k],[.17,.16,.15,.13,.12,.08],[1,.8,.8,.5,.5,.25],seed=9) for k in(1,1.009)],1))[:len(T)]; d.add('air',a,edges(sk,.4,.03),-25,env=g(1.),stack=-8)                                                              # iron skin, damped, always there
    # crystals on the crust: only a shimmer over the roar, thicker the faster we fall
    for i,(m,z) in enumerate((('G#5',-.9),('C6',.9),('D#6',-.3))): d.add('air',a+.1*i,V.bowed(m,sl-a-.1*i+.02,d.sd(),v=8,att=1.8,rel=.05,az=z,grit=2.4,turn=2.2),-35,env=g(1.05),stack=-1)
    d.add('air',a,V.swarm(a,sl,lambda t:8+80*u(t)**1.6,GLINT,d.sd(),beta=5,spread=PI,lean=lambda t:.25+.5*u(t),kind='ping',flutter=.8),-28,env=[(a,-9),(a+1.5,-4),(sl-.2,1)],stack=1)
    for k in c.all('branch'): # an open mouth in the side: for a moment the wall on that ear is missing
        t,z=k['t'],k.get('az',1.); n=int(.5*SR); x=rng(d.sd()).normal(size=n); x=reson(x,196,5)+.6*reson(x,392,6)+.3*reson(x,655,7); d.add('air',t-.22,x*np.sin(PI*np.arange(n)/n)**3,-21,'max',az=ctl([(0,z*.3),(n,z*2.5)],np.arange(n)),stack=-2) if a+.2<t<sl-.2 else None
    G_=[(e['t'],e.get('az',(-1)**i*.9)) for i,e in enumerate(c.all('iron_joint')) if lip+.35<e['t']<sl-.15]; few=len(G_)<7
    for i,(t,z) in enumerate(G_): # hub rings: a knock, then the note of the ring, high as it comes and low as it goes; together they are the three-note figure
        m=(('E5','G#5','D#6','C#5','G#5','E6') if few else ('E5','G#5','D#6','C#5','E5','G#5','D#6','G#5','C#6','D#6','E6','G#6'))[i%(6 if few else 12)]; f=V.hz(m); k=float(u(t)); y=V.struck(f,d.sd(),2.3,V.IRON,.9,az=z*.8,bend=(40,-70,.20),dur=2.4,split=.0022); w=V.struck(f/2,d.sd(),1.7,V.IRON,.5,az=-z*.5,bend=(40,-70,.20),dur=2.4); y[:len(w)]+=w[:len(y)]*.5
        x=F.modal([301,447,643,1152],[.2,.16,.13,.08],[1,.8,.7,.4],seed=i); y[:len(x)]+=V.pan2(x,np.sin(z)*.5)*.8; d.hit('air',t,y,-23+9.5*k**.6+(i%3==0)*1.-(0 if few else 1.5),1.6,.5,stack=-3); d.whoosh('air',t+.03,.24,.13,400,6000,-27+10.5*k**.6,az=(0,PI),body=1.,sends=dict(stack=-6))
    # the foot of the stack: water into water on an iron floor, the whole shaft answering above
    sp=F.splash(d.sd(),2.3,2.9); d.hit('top',sl,sp,-9.5,2.6,.6,thin=420,stackT=-6); d.hit('top',sl,F.thud(51.9,1.0,d.sd()),-13,2.); d.hit('top',sl+.17,F.thud(69.3,.4,d.sd()),-18,az=.8); d.hit('top',sl+.004,F.modal([103.8,155,233,311,466,655,980],[1.1,.9,.8,.6,.45,.3,.2],[1,.8,.8,.6,.45,.3,.2],seed=3),-17,1.5,stackT=-4)
    B=np.zeros((int(3.2*SR),2)); r=rng(d.sd())
    for i,m in enumerate(('C#3','G#3','C#4','E4','G#4','E5','G#5')+GLINT): x=V.struck(m,d.sd(),2.8 if i<7 else 1.8,V.IRON if i<7 else V.BAR,.7,az=(-1)**i*r.uniform(.3,1.4),dur=3.1,split=.0016); B[:len(x)]+=x[:len(B)]*r.uniform(.6,1)*(1.3 if i<7 else .45)
    x=conv(sp[:int(.5*SR)],B); d.add('top',sl+.02,edges(x[:int(3.*SR)],.01,.8),-20.5,'max',stackT=0)
    m=cl+.35; w=max(cl-sl,.6); d.bub('top',sl+.01,m,[(sl,52000),(sl+.6,36000),(sl+.75*w,8000),(m,1500)],.4,[(sl,40),(sl+.9,16),(m+.1,8)],3.0,-13,env=[(sl,0),(sl+.45,-1.5),(sl+.75*w,-13),(m,-26)],beta=1.4,alpha=1.35,xi=.6,rise=.5,spread=PI,fin=.01,fout=.4,sends=dict(stackT=-10)); d.noise('top',sl+.02,cl+.3,BROWN,-16,env=[(sl,0),(sl+.5,-2),(cl+.3,-24)],mod=1.,rate=2.5,corr=.9,fin=.01)
    d.bub('wat',sl+.05,sl+.8,[(sl,9000),(sl+.8,2500)],1,14,2.3,-15,xi=1.1,rise=.7,spread=PI,beta=2)
def note(d,bus,t,m,lufs,az=0.,seed=0,halo=.5,**sends): # a drop that lands on a note: the bubble it traps is just the right size, and something hollow nearby agrees
    f=V.hz(m); r=rng((seed,3)); b=bubble(3.26/f,.004,.42,.0008); x=np.zeros((int(2.6*SR),2)); p=np.sin(az)*.8; x[:len(b)]+=V.pan2(b,p); k=tick(2200,8000,.8,(seed,4)); x[:len(k)]+=V.pan2(k,p)*.05; k=bubble(3.26/f/2.02,.05,.8,.0004)*.10; i=int(.082*SR); x[i:i+len(k)]+=V.pan2(k,p)
    w=V.struck(f,(seed,5),2.9,V.WINE,.12,az=az,att=.02,dur=2.5); x[:len(w)]+=w[:len(x)]*.42*halo; w=V.struck(f*2,(seed,6),1.3,V.WINE,.1,az=-az,att=.03,dur=1.6); x[:len(w)]+=w*.05*halo; d.add(bus,t,x,lufs,'max',**sends)
def clay(d): # the intimate one: a trickle in an old clay pipe, roots, and a summer evening on the other side of the soil
    c=d.c; q=c.t; cl,mo=q('clay_in'),q('mouth'); a=cl-.25; e=mo+.15; L=mo-cl; r=rng(8)
    d.bub('air',a,e,[(a,1500),(cl+1.2,520),(mo-1.2,480),(mo,1500)],.7,8,2.7,-32,env=[(a,5),(cl+1.,0),(mo-.9,0),(mo,4)],beta=5,xi=.18,az=lambda t:.5*np.sin(t*1.3),spread=1.3,flutter=.6,fin=.25,sends=dict(clay=-1)); d.bub('air',a,e,1300,.3,2,3.4,-38,env=[(a,3),(cl+1,0),(mo-.8,0),(mo,4)],alpha=1.2,beta=3,spread=1.8,fin=.25,sends=dict(clay=-3))
    # above us: soil, then a street. Traffic as a pressure more than a sound; one car, one walker; and where daylight comes in, so do the birds
    d.noise('top',cl-.3,mo+.1,[(24,-6),(38,0),(62,0),(98,-3),(170,-9),(330,-22),(600,-40)],-39,mod=.5,rate=.35,corr=.8,fin=.8,fout=.3)
    earth=lambda x,f=190: lp(hp(x,40),f,2)
    if L>5: at=cl+.30*L; d.add('air',at-2.5,earth(F.car(71,5.,8.),300),-32.5,'max',az=-.5,clay=-4); x=F.steps(72,8,1.75,None)[1]; d.add('air',cl+.60*L-1.6,earth(x,260),-37,'max',az=.9,clay=-2)
    K=c.all('crack'); B=[F.thrush(33,4,.80),F.sparrow(34),F.thrush(35,3,.74),F.sparrow(38),F.thrush(36,3,.86)]; o=lambda t:sum(np.exp(-((t-k['t'])/.75)**2) for k in K) if K else 0*t
    if K: d.noise('air',cl,mo-.2,[(180,-9),(500,-2),(1500,0),(4000,-5),(9000,-16)],-41,env=lambda t:-26+26*np.clip(o(t),0,1),mod=.3,rate=1,corr=.2,fin=.4,fout=.4,sends=dict(clay=-4))                                    # outside air at each crack
    for i,k in enumerate(K): x=bp(B[i%5],1300,6500,2); z=k.get('az',.6); n=len(x); d.add('air',k['t']-.45*min(n/SR,1.8),x,-34.5-(i%2)*2.5,'max',az=ctl([(0,z*.5),(n,z*2.2)],np.arange(n)),clay=1)
    for i,j in enumerate(c.all('clay_joint')): d.hit('air',j['t'],F.lip(d.sd()),-34-(i%2)*2,az=(-1)**i*.5,clay=2)
    for j in c.all('roots'): x=F.root(d.sd()); s=np.sign(j.get('az',1)); d.hit('air',j['t']-.3,x,-31.5,az=ctl([(0,s*.7),(.55*SR,s*1.9),(len(x),s*2.6)],np.arange(len(x))),clay=-5); d.hit('air',j['t']-.22,F.root(d.sd()),-37,az=-s*1.2,clay=-5)
    # every root tip holds a drop, and some of them land on a note: a wandering at first, and at the end the figure, B D A
    W=(('D5',.10),('B4',.18),('D5',.245),('A4',.315),('B4',.395),('D5',.455),('F#5',.525),('E5',.58),('B4',.645),('D5',.735),('A5',.845)); more=[(m,x+.033) for m,x in(('G5',.145),('F#4',.28),('D5',.35),('A4',.49),('G4',.61))] if L>9 else []
    for i,(m,x) in enumerate(sorted(W+tuple(more),key=lambda k:k[1])): last=x>.64 and m in('B4','D5','A5'); d.note('air',cl+(x+(0 if last else r.normal()*.006))*L,m,(-27.5 if last else -31+r.uniform(-2.5,1)),az=(-1)**i*r.uniform(.3,1.2),seed=300+i,halo=.6 if last else .28,clay=2,glass=-10)
    for x in np.sort(r.random(int(9+1.2*L)))*L*.93: d.hit('air',cl+.3+x,F.drip(r.uniform(.0011,.0026),d.sd()),-42+r.uniform(-4,3),az=r.uniform(-2.4,2.4),clay=4)
    b=mo-min(3.2,.4*L); d.noise('air',b,mo+.02,[(45,-3),(90,0),(200,-3),(450,lambda t:-22+16*np.clip((t-b)/3,0,1)),(1300,lambda t:-50+34*np.clip((t-b)/3,0,1)**2),(5000,lambda t:-75+45*np.clip((t-b)/3,0,1)**2)],-28,env=[(b,-24),(mo-.6,-4),(mo,0)],mod=.4,corr=.7,fin=.8,fout=.03,post=lambda x:width(x,.35),sends=dict(clay=-6))      # a very big room ahead, through the end of the pipe
def trunk(d): # the city's river under its streets
    c=d.c; q=c.t; mo,sp,ri,ha,we,pg=q('mouth'),q('splash'),q('rise'),q('hall'),q('weir'),q('plunge'); R=dict(brick=-5); v=lambda t:c.at('speed',t); H=lambda t:sm((t-ha+.25)/1.1); r=rng(21)
    d.bub('air',mo-.02,ri+1.4,[(mo,6000),(sp,4500),(ri+1.4,2000)],.5,9,3.1,-30,env=[(mo-.02,0),(mo+.3,-5),(sp-.2,-8),(ri+1.4,-20)],az=lambda t:PI-.5*np.clip(sp-t,0,1),spread=.9,rear=2600,sends=dict(brick=0))                            # the pipe we came from, pouring behind us
    d.noise('air',mo+.15,sp+.02,[(60,-6),(180,0),(500,-4),(1800,-15),(8000,-30)],-25,env=[(mo,-20),(sp-.5,-7),(sp,0)],mod=.7,rate=2,corr=.1,fin=.3,fout=.02)                                                                   # the hang: hardly any wind, the voices have it
    d.hit('top',sp,F.splash(d.sd(),2.5,3.),-9.5,2.4,.6,thin=520,brickT=-3); d.hit('top',sp,F.thud(38.9,.9,d.sd()),-14,brickT=-16); d.bub('wat',sp+.05,ri+.1,[(sp,12000),(ri,1500)],.9,16,2.3,-15,env=[(sp,0),(sp+.35,-3),(ri,-14)],xi=.9,rise=.7,spread=PI,beta=1.8,fin=.02); d.bub('air',ri-.05,ri+1.7,[(ri,14000),(ri+1.7,2500)],.3,6,3.4,-23,env=[(ri,0),(ri+1.7,-14)],spread=2.4,sends=R)
    # the river: three sizes of water, always moving under us, louder as it hurries; brick throws it back from every side
    b=ri-.1; let=lambda t:-(3+3.5*np.exp(-np.clip(t-ha,0,99)/1.3))*sm((t-ha+.12)/.24); d.bub('air',b,pg+.05,lambda t:1500*v(t),.3,10,3.3,-28,env=lambda t:let(t)+9*np.log2(np.clip(v(t),1.2,9)/5),beta=2.8,az=lambda t:.5*np.sin(t*.9),spread=1.8,flutter=.55,sends=R); d.bub('air',b,pg+.05,lambda t:900*v(t),1.2,18,2.7,-29.5,env=lambda t:let(t)+9*np.log2(np.clip(v(t),1.2,9)/5),beta=2.6,xi=.35,rise=.4,spread=2.2,flutter=.7,sends=R)
    d.noise('air',ri+.2,we+.4,[(70,-8),(220,-1),(600,0),(1800,-7),(6000,-18),(12000,-32)],-28.5,env=lambda t: .6*let(t)+26*np.log10(np.clip(v(t),1.,9)/8),mod=.7,rate=2,corr=.06,fin=.6,fout=.4,sends=R); d.noise('air',ri,pg,BROWN,-30,env=lambda t:9*np.log2(np.clip(v(t),1.2,9)/5),mod=.8,rate=1.6,corr=.8,fin=.6,fout=.1,sends=dict(brick=-12))
    d.noise('air',ri+.1,we+.2,[(1500,-20),(3000,-5),(5500,0),(10000,-4),(15000,-14)],-34,env=lambda t:let(t)+7*np.log2(np.clip(v(t),1.2,9)/5),mod=.7,rate=5,corr=.03,fin=.5,fout=.3,sends=dict(brick=-8))      # the skin of the river, torn
    g=grid(mo,pg); z=rng(d.sd()).normal(size=(len(g),2)); f1=80.; tone=lambda fs: sum(reson(z,f,k)*a for f,k,a in fs); h=H(g)[:,None]; x=tone(((80,9,1.),(167,12,.7),(245,14,.4)))*(1-h)+tone(((38.9,9,1.),(77.8,14,.9),(116.5,16,.6),(155.6,18,.35)))*h+.12*lp(z,130); d.add('air',mo,edges(x*(1+.3*slow(len(g),.5,d.sd()))[:,None],1.,.05),-33,env=[(mo,-6),(ri+1,0),(we,2)],brick=-6)                              # the barrel's own lowest notes, then the hall's
    x=ri+.7; i=0
    while x<we-.2: d.lap('air',x,-28.5+r.uniform(-2.5,2)+3*float(H(np.array([x]))[0]),(-1)**i*r.uniform(.3,1.3),1.7,brick=-4); x+=r.uniform(.55,1.05); i+=1      # waves folding against the walls
    x=ri+1.1; i=0
    while x<we-.3: h=float(H(np.array([x]))[0]); q=float(np.clip(v(x)/4,.6,1.6)); d.swirl('air',x,-23-4*h+r.uniform(-4,2.5)+1.5*np.log2(q),(-1)**i*(1 if r.random()<.8 else -1),q,1.+.4*h,brick=-5); x+=r.uniform(.34,.95)/q**.5; i+=1      # boils and eddies overtaken by us
    # gratings: a window of street opens overhead, passes, closes. In the hall the roof is far up, so they are smaller
    G=[]
    for j in c.all('grate'):
        if mo+.2<j['t']<we-.3 and (not G or j['t']-G[-1]['t']>.42): G.append(j)
    kinds=('steps','car','bell','cycle'); same=len({j.get('kind') for j in G})<=1
    for i,j in enumerate(G):
        t,z=j['t'],j.get('az',(-1)**i*.4); far=float(H(np.array([t]))[0]); lo=-5*far; k=j.get('kind') or kinds[i%4]; k=kinds[i%4] if same or i<4 else k; w=lambda x,t=t,far=far:-22*np.clip(np.abs(x-t)/(.62+.5*far),0,1)**1.4-60*np.clip((np.abs(x-t)-1.5)/.6,0,1); sw=lambda n,t0,t=t,z=z:(lambda x:z+np.sign(z or 1)*.9*np.clip((x-t)/.8,0,2.2))(t0+np.arange(n)/SR)
        d.noise('air',t-1.9,t+1.9,[(80,-6),(160,0),(400,-2),(1100,-7),(3500,-13),(9000,-24)],-28+lo,env=w,mod=.3,rate=1,corr=.15,fin=.4,fout=.4,post=lambda x:width(x,.7),sends=dict(brick=-2))
        if i in(0,): d.add('air',t-.55,bp(F.thrush(51,3,.82),1200,6000),-33+lo,'max',az=z,brick=3)                                                                                                                    # a blackbird has the last of the sun
        if k=='steps': at,x=F.steps(400+i,6,1.82,2); y=place(x,sw(len(x),t-at)); d.add('air',t-at,y,-22+lo,'max',env=lambda x,w=w:.55*w(x),brick=1)
        elif k=='car': x=F.car(410+i,5.,9.5); n=len(x); d.add('air',t-2.5,place(x,ctl([(0,-1.2),(n,1.2)],np.arange(n))),-20.5+lo,'max',env=lambda x,w=w:.55*w(x),brick=-1)
        elif k=='bell': x=lp(F.bikebell(420+i),5200,1); d.add('air',t-.32,x,-29+lo,'max',az=z*1.4,brick=5)
        elif k=='cycle': x=F.freewheel(430+i,2.4,16); d.add('air',t-1.1,place(x,sw(len(x),t-1.1)),-29+lo,'max',brick=2); y=lp(F.bikebell(440+i,1864.7,(0,)),3600,1); d.add('air',t+.35,y,-35+lo,'max',az=1.8,brick=7)
        d.hit('air',t+.02,F.drip(.0021,d.sd()),-31,az=z,brick=4)                                                                                                                                                       # and one drop off the iron
    # side streams falling in: heard a second and a half ahead, one flank, then behind; the gap between ear and water sets everything
    SF=[]
    for j in c.all('sidefall'):
        if ri<j['t']<we and (not SF or j['t']-SF[-1]['t']>.25): SF.append(j)
    n_=max(1,len([j for j in SF if j['t']>ha]))
    for j in SF:
        t=j['t']; az_=j.get('az',1); thru=abs(az_)<.2; s=np.sign(az_) or 1.; vv=max(1.5,float(v(t))); hh=float(H(np.array([t]))[0]); D0=1.3+1.6*hh; D=lambda x,t=t,D0=D0: np.sqrt(D0**2+(vv*(x-t))**2); w=min(2.4,2.+hh); a,b=max(mo+.2,t-w),min(t+w,pg+.05); E=lambda x,D=D,D0=D0:-20*np.log10(D(x)/D0); A=lambda x,t=t,s=s,D0=D0:s*np.arctan2(D0,vv*(t-x)); f=lambda x,D=D,D0=D0,a=a:tvf(x,lambda T,F_:lpH(F_,14000/(D(T)/D0)**1.7,.8),a); lv_=-23.5+.5*(1-hh)-(3+5*np.log10(n_) if hh>.5 else 0)
        d.bub('air',a,b,17000,.25,8,3.5,lv_,env=E,az=A,spread=.6,beta=1.8,post=f,fin=.7,fout=min(.8,.3*(b-a)),sends=dict(brick=-1)); d.bub('air',a,b,2600,2.,20,2.6,lv_-5,env=E,az=A,spread=.6,beta=2,post=f,fin=.7,fout=.5,sends=dict(brick=-3)); d.noise('air',a,b,BROWN,lv_-8,env=E,fin=.7,fout=.5)
        if thru: d.hit('top',t,F.splash(d.sd(),.9,1.4),-18,1.6,.5,thin=500,brickT=-4); d.bub('air',t-.02,t+.7,[(t,45000),(t+.7,5000)],.2,3,4.,-19,env=[(t,0),(t+.7,-20)],spread=PI,fin=.01,fout=.2,sends=R)          # straight through it
    # drips off the crown, some of them in tune; the hall answers late
    x=mo+.4
    while x<we-.6: d.note('air',x,('Eb5','Bb4','F5','G5','Bb5','C5')[r.integers(6)],r.uniform(-41,-35),az=r.uniform(-PI,PI),seed=d.sd(),halo=.25,brick=5) if not sp-.1<x<ri+.3 else None; x+=r.exponential(.5)+.18
    d.hit('top',ha,F.thud(51.9,1.1,d.sd()),-24,brickT=2); d.noise('air',ha-1.2,ha+1.6,[(50,-3),(120,0),(300,-3),(900,-9),(4000,-20)],-23,env=[(ha-1.2,-22),(ha+.1,0),(ha+1.6,-20)],mod=.5,rate=1.5,corr=.1,fin=.6,fout=.7,sends=dict(brick=-2))                                      # the walls let go of us: a breath as wide as the hall
    # the weir announces itself, then takes everything
    a=we-min(3.4,.7*(we-ha)+.6); U=lambda t:np.clip((t-a)/(we-a),0,1); o=lambda x:tvf(x,lambda T,f:lpH(f,260*55**U(T)**1.5,1.),a); d.bub('air',a,pg+.03,42000,.4,38,3.0,-12.5,env=[(a,-24),(we-1.6,-12),(we,0),(we+.35,-6),(pg-.1,-5)],beta=1.3,alpha=1.35,xi=.5,rise=.4,az=0,spread=1.5,post=o,fin=.8,fout=.05,sends=dict(brick=-9)); d.noise('air',a,pg+.03,BROWN,-18,env=[(a,-22),(we-1.6,-11),(we,0),(we+.35,-9),(pg-.1,-9)],mod=.8,rate=2,corr=.8,fin=.8,fout=.04,sends=dict(brick=-16))
    d.bub('air',we-.6,pg+.03,[(we-.6,9000),(we,40000),(pg,60000)],.2,3.2,3.9,-17,env=[(we-.6,-16),(we,-1),(pg,1)],alpha=1.3,beta=1.8,spread=PI,fin=.3,fout=.04,sends=dict(brick=-12)); d.noise('air',we-.2,pg+.03,[(150,-6),(500,0),(1500,-3),(5000,-9),(12000,-20)],-20,env=[(we-.2,-14),(pg,1)],mod=.6,rate=4,corr=.05,fin=.15,fout=.03)      # over the edge: white water beside us and wind
    d.hit('top',pg,F.splash(d.sd(),3.,3.4),-8.5,2.6,.6,thin=520,brickT=-6); d.hit('top',pg,F.thud(46.2,1.1,d.sd()),-12.5)
FIZZ=('F#4','G#4','C#5','F#5','G#5','C#6','F#6','G#6')      # in tune with every chord that passes over the blower
def plant(d): # the treatment works, from under water
    c=d.c; q=c.t; pg,ba,uv,si=q('plunge'),q('bars'),q('uv'),q('silence'); R=dict(deep=-8); E0=uv+.5
    d.bub('wat',pg+.02,ba-.4,[(pg,16000),(pg+.7,5000),(pg+2.,600),(ba-.4,120)],.8,[(pg,18),(pg+1.2,8),(ba,5)],2.6,-17,env=[(pg,0),(pg+.7,-5),(pg+1.7,-15),(ba-.4,-23)],xi=.9,rise=.7,spread=PI,beta=1.8,fin=.01,fout=.4,sends=R); d.noise('wat',pg+.02,ba,[(30,-3),(55,0),(120,-3),(300,-12),(900,-30)],-17,env=[(pg,0),(pg+.7,-6),(pg+2,-14),(ba,-18)],mod=.9,rate=1.6,corr=.8,fin=.02)
    d.noise('wat',pg+.3,E0,[(38,-2),(80,0),(190,-3),(450,-11),(1300,-27),(5000,-55)],-31,env=[(pg,0),(uv-.5,0),(E0,-14)],mod=.5,rate=.5,corr=.4,fin=1.,fout=.5,sends=dict(deep=-8))
    # the blower house, felt through a hundred metres of pipe and water: a big lobed blower at 46 turns a second is an F sharp, and everything here is tuned to it. Two machines, never quite together, so it breathes
    a=pg+.9; g=grid(a,E0+.3); pm=[p_['t'] for p_ in c.all('plume')] or [(ba+uv)/2]; k=len(g)//240+2; W=lambda sd,h=.22: np.interp(np.arange(len(g))/240,np.arange(k),slow(k,h,(d.s,sd),200)); y=np.zeros((len(g),2))
    for m,dt,pan in((0,-.0021,-.5),(1,.0026,.5)):
        ph=TAU*np.cumsum(46.249*(1+dt+.0016*W(m)))/SR
        for h,z in((1,.75),(2,1.),(3,.62),(4,.36),(5,.10),(6,.22),(8,.12),(9,.06),(12,.05)): y+=V.pan2(np.sin(h*ph+h*h)*z*(1+.22*W(10*m+h+3,.5)),pan*min(1,h/4))
    y+=.8*np.stack([lp(bp(rng((d.s,40+j)).normal(size=len(g)),85,100,1),200)*3 for j in(0,1)],1); d.add('wat',a,edges(y,2.2,.7),-25,env=[(a,-12),(ba,-5),(pm[0],0),(pm[-1],0),(uv,-6),(E0+.3,-16)],deep=-6)
    # the screen: steel bars taller than houses. The current leans on them and they groan; between two of them it squeezes past both ears
    for i,(q0,f0,z,L) in enumerate(((ba-2.5,46.25,-.7,-24),(ba-1.25,61.7,.8,-22),(ba-.35,46.25,-.2,-21),(ba+.7,55.,-1.9,-26))): x=F.groan((3.,2.6,2.9,2.6)[i],d.sd(),f0,path=(((0,.72),(.4,1.05),(.7,1.28),(1,.75)),((0,.8),(.5,1.25),(1,.9)),((0,1.),(.3,1.4),(.6,1.15),(1,.7)),((0,1.1),(1,.7)))[i]); d.add('wat',q0,x,L,'max',az=z,deep=-2)
    g=grid(ba-2.6,ba+1.4); z=rng(d.sd()).normal(size=(len(g),2)); x=sum(reson(z,f,k)*a_ for f,k,a_ in((46.2,14,1.),(92.5,18,1.),(140.4,20,.7),(194,22,.45),(277,24,.25)))*np.exp(-np.abs(g-ba)/.85)[:,None]; d.add('wat',g[0],edges(x,.4,.4),-24,deep=-4)
    for s in(-1,1):
        t0,x=whoosh(ba+.03*s,.75,.34,150,1500,d.sd(),az=(s*.45,s*2.5),body=1.6); d.add('wat',t0,x,-19,'max',deep=-6); d.add('top',ba+.03*s,V.struck(92.5*(1+.011*s),d.sd(),3.2,V.IRON,.22,split=.004,az=s*1.2,att=.05,dur=3.),-27,'max',deepT=-3)
    # the aeration tank: rows of discs, each a small forest of bubbles. The roar of a hundred thousand, close ones fizzing past the ears, and among them those that happen to be in tune
    d.bub('wat',ba+.5,E0,9000,.7,6,2.6,-27,env=[(ba,-12),(pm[0],0),(pm[-1],0),(E0,-22)],beta=2.4,spread=PI,az=PI*.5,flutter=.5,fin=.7,fout=.6,sends=R)
    many=-2.5*np.log10(max(1,len(c.all('plume'))/3))+2.
    gp=min([b-a for a,b in zip(pm[:-1],pm[1:])] or [2.]); wd=float(np.clip(.44*gp,.2,.52))      # how long one row lasts
    for n,p_ in enumerate(c.all('plume')):
        t,s=p_['t'],p_.get('az',.5); A=lambda x,t=t,s=s: s*(.5+1.9*sm((x-t+.8)/1.6)); E=lambda x,t=t:-30*(1-np.exp(-((x-t)/wd)**2)); d.bub('wat',t-1.15,t+1.15,30000,.6,6,2.75,-20.5+many,env=E,az=A,spread=.9,beta=1.8,xi=.25,flutter=.3,sends=R); d.bub('wat',t-.8,t+.8,420,2.2,8,1.6,-20.5+many,env=E,az=A,spread=1.5,beta=3,xi=.7,rise=.8,sends=R); d.bub('top',t-1.,t+1.,5200,.25,1.6,2.9,-24+many,env=E,az=A,spread=1.4,beta=3,rear=2500); d.noise('wat',t-1.,t+1.,[(50,-4),(110,0),(260,-6),(700,-20)],-25+many,env=E,mod=.6,rate=3)
        d.add('top',t-1.2,V.swarm(t-1.2,t+1.3,lambda x,t=t:560*np.exp(-((x-t)/(wd*1.05))**2)+4,FIZZ,d.sd(),beta=3.2,az=A,spread=1.3,lean=lambda x,t=t:.35+.35*np.clip(x-t+.5,0,1),kind='bub',flutter=.5),-27.5+many,deepT=-3)
        for k in range(3): z=rng((d.s,k)); q=t+z.normal()*wd*.8; x=F.chirp(z.uniform(88,150),z.uniform(190,300),z.uniform(.16,.28),att=.012,curve=1.1,late=.03); d.hit('wat',q,x,-23+z.uniform(-4,1),az=s*z.uniform(.3,1.6),deep=-8)      # the big wobbling ones among the small
    d.bub('wat',pm[-1]+.3,uv+1.8,[(uv-1,160),(uv+1.8,12)],.35,1.4,2.,-37,beta=5,spread=2.8,fin=.4,fout=.6)                                   # last beads fraying
def uv_(d): # the lamp channel: hardly any water sound at all, then current
    c=d.c; q=c.t; uv,le,ga,si=q('uv'),q('lamps_end'),q('gasp'),q('silence'); a,b=uv-.25,q('open')+.12; g=grid(a,b); u=lambda t:np.clip((t-uv)/(si-uv),0,1); r=rng(41); Z=score.stairs(uv,ga,si); key=lambda x: score.THIRDS[int(np.clip(np.searchsorted(Z,x,'right')-1,0,4))]; root=lambda x: (lambda f: f if f>90 else 2*f)(V.hz(key(x)[0]+'2'))
    # ballasts: twice mains, which is as near a B as makes no difference. A choke's buzz (odd, pinched, a little rough), softened by water, climbing key by key as the lamps come faster
    y=np.zeros((len(g),2)); k=len(g)//240+2; W=lambda sd,h: np.interp(np.arange(len(g))/240,np.arange(k),slow(k,h,(d.s,sd),200))
    for j in range(5):
        f=root(Z[j]+.01); e=sm((g-Z[j]+.05)/.1)*sm((Z[j+1]+.05-g)/.1) if j<4 else sm((g-Z[j]+.05)/.1)
        for i,(dt,pan) in enumerate(((-.0012,-.7),(.0004,.1),(.0015,.8))): # three racks, slightly apart
            ph=TAU*f*(1+dt)*g+i; y+=V.pan2(sum(z*np.sin(m*ph+m*.7+.25*np.sin(ph)) for m,z in((1,1.),(2,.62),(3,.42),(4,.30),(5,.24),(6,.16),(7,.17),(9,.12),(11,.10),(13,.07),(15,.05)))*e*(1+.12*W(i,1.5)),pan)
    y=tvf(y,lambda T,f: lpH(f,500*7**u(T),1.3),a); d.add('top',a,edges(y,1.1,.015),-26,env=[(a,-9),(uv+.9,-2),(le,1),(si,2)],glassT=-12)
    # glass harmonics over it: the quartz sleeves, high partials of the same key, each flickering alone, left and right never quite equal
    for k_,(R_,n) in enumerate(score.THIRDS):
        t0,t1=max(Z[k_]-.12,a),min(Z[k_+1]+.12,b); h=grid(t0,t1); x=np.zeros((len(h),2))
        for i,f in enumerate([V.hz(m)*o for m in n for o in(1,2,4) if V.hz(m)*o<9000]):
            for ch in(0,1): fl=np.clip(np.interp(h,np.arange(t0,t1,.004),slow(len(np.arange(t0,t1,.004)),float(2+8*u(t0)),(d.s,k_,i,ch),250))+.1,0,None)**1.3; x[:,ch]+=np.sin(TAU*f*(1+r.normal()*.0012)*h+r.random()*6+.15*np.sin(TAU*root(t0+.2)*h))*fl*(900/f)**.5
        d.add('top',t0,edges(x,.12,.12 if k_<4 else .015),-31,env=[(uv,-7),(uv+1.2,0),(si,8)],glassT=-3)
    lam=[(e['t'],e.get('az',.9)) for e in c.all('lamp') if e['t']<si-.04]
    for i,(t,z) in enumerate(lam): # each lamp: a swell of its hum and a breath of light, from ahead to behind
        gap=min([abs(t-o) for o,_ in lam if o!=t] or [.4]); w=float(np.clip(gap*.42,.032,.16)); n=int(w*4.4*SR); tt=(np.arange(n)/SR-w*2.2)/w; e=np.exp(-tt**2); f=root(t); y=(bp(rng(d.sd()).normal(size=n),900,6500,1)*.4+sum(np.sin(TAU*f*k*np.arange(n)/SR+k)*(1./k) for k in(1,2,3,5,7,9,11,13)))*e; s=np.sign(z) or 1; d.add('wat',t-w*2.2,edges(y,.004,.004),-26+4*u(t),'max',az=ctl([(0,s*.3),(n,s*2.7)],np.arange(n)),deep=-6)
    a=uv+1.; d.noise('wat',a,ga+.1,[(60,-6),(160,0),(380,-1),(1000,lambda t:-14+11*u(t)),(3000,lambda t:-34+27*u(t)),(9000,lambda t:-60+50*u(t))],-15,env=[(a,-20),(le,-6),(ga,0)],mod=.6,rate=3,corr=.2,fin=.6,fout=.1,sends=dict(deep=-12))
    if si-ga>.4: # air again: a fast shallow stream in a wide concrete pipe, the disc of day growing
        d.hit('air',ga,F.splash(d.sd(),.7,1.4),-15,1.5,pipe=-4)
        w=lambda t:np.clip((t-ga)/(si-ga),0,1); d.bub('air',ga-.02,si+.02,lambda t:12000+24000*w(t),.25,9,3.5,-15,env=[(ga,-6),(si-.7,-2),(si,1)],beta=1.9,az=lambda t:.4*np.sin(3*t),spread=1.5,fin=.03,fout=.015,sends=dict(pipe=-6)); d.noise('air',ga-.02,si+.02,[(70,-9),(200,-2),(520,0),(1500,-3),(4500,lambda t:-14+9*w(t)),(11000,lambda t:-30+18*w(t))],-13.5,env=[(ga,-13),(si,1)],mod=.6,rate=3,corr=.1,fin=.1,fout=.015,sends=dict(pipe=-9)); d.noise('air',ga,si+.02,BROWN,-19,env=[(ga,-10),(si,1)],mod=.7,rate=2.5,corr=.8,fin=.2,fout=.015)
    b=max(le,si-4.5)-.6; t=grid(b,si+.015); v=(t-b)/(si-b); x=tvf(rng(d.sd()).normal(size=(len(t),2)),lambda T,f: np.exp(-.5*(np.log2(np.maximum(f,5)/(400*16**np.clip(T/(si-b),0,1)**1.3))/.8)**2)); fl=.5+.5*np.sin(TAU*np.cumsum(9+15*v)/SR); x*=(v**1.6*(.55+.45*fl))[:,None]; d.add('top',b,edges(x,.2,.012),-16,'max',pipeT=-10)                                       # the wall streaming by, joint after joint, until the ticks are a tone
    d.whoosh('top',si+.005,2.2,.02,240,6500,-15,az=(0,0),body=1.2,sub=44)
def plate(seed,f=71.,hard=1.): # a cast-iron flap as wide as a door: low bending modes, a hinge that knocks, wet edges
    o=np.zeros(int(2.2*SR)); F.put(o,0,F.modal([f*k for k in(1,1.66,2.63,3.42,3.71,5.77,7.9,9.1,12.6)],[.95,.85,.7,.6,.55,.4,.28,.24,.15],[1,.95,.8,.6,.7,.5,.35*hard,.3*hard,.2*hard],seed=seed,att=.0012),.8); F.put(o,0,F.tick(250,2600,5,(seed,1)),.55*hard); F.put(o,.041,F.modal([612,987,1530,2380],[.12,.1,.07,.05],[1,.7,.5,.3],seed=seed+1),.22*hard); F.put(o,.043,F.tick(900,5000,2,(seed,2)),.2*hard); F.put(o,.11,F.modal([f*1.66,f*2.63,f*5.77],[.4,.3,.2],[1,.8,.4],seed=seed+2),.22); return o
def dawn(d):
    c=d.c; q=c.t; bu,p2,s2,ld=q('burst'),q('plunge2'),q('surface2'),q('last_drop'); E=c.dur; fl,op,si=q('flap'),q('open'),q('silence')
    # the flap of the outfall: it swings down on its hinge, the day goes out, nothing; then the water throws it open
    x=F.groan(.75,d.sd(),88.,path=((0,.75),(.6,1.25),(1,.9))); d.add('top',fl-.62,x,-17,'max',pipeT=-4); d.hit('top',fl,plate(3,66.,.8),-9.5,2.2,.6,pipeT=-4)
    d.hit('top',op,plate(4,74.,1.),-14,1.8,.55,pipeT=-6); w=lambda t:np.clip((t-op)/max(bu-op,.05),0,1)
    if bu-op>.12: d.noise('air',si-.3,bu+.06,[(80,-8),(220,-1),(700,0),(2000,-3),(6000,lambda t:-20+15*w(t)),(13000,lambda t:-38+27*w(t))],-15.5,env=[(si-.3,-14),(op-.1,-11),(op,-7),(bu,0)],mod=.6,rate=4,corr=.12,fin=.25,fout=.05,sends=dict(pipe=-9)); d.bub('air',si-.3,bu+.06,lambda t:9000+26000*w(t),.25,10,3.4,-17,env=[(si-.3,-14),(op-.1,-11),(op,-7),(bu,0)],beta=1.8,spread=PI,fin=.25,fout=.05,sends=dict(pipe=-8)); d.noise('air',op,bu+.05,BROWN,-19,mod=.6,fin=.02,fout=.05)      # the last metres of pipe in full daylight
    d.hit('air',bu,F.splash(d.sd(),1.5,2.),-15,2.,open=-6); d.noise('air',bu,p2+.02,[(60,-8),(200,0),(700,-3),(3000,-8),(10000,-15)],-20,env=[(bu,-2),(bu+.35,-5),(p2,1)],mod=.6,rate=5,corr=.06,fin=.01,fout=.02); d.bub('air',bu,bu+1.4,[(bu,24000),(bu+1.4,3000)],.3,8,3.4,-18,env=[(bu,0),(bu+1.2,-13)],spread=PI,beta=2,fin=.005,sends=dict(open=-9))
    d.hit('top',p2,F.splash(d.sd(),1.8,2.4),-12.,2.); d.hit('top',p2,F.thud(55,.8,d.sd()),-18); d.bub('wat',p2+.04,s2+.2,[(p2,12000),(p2+.5,3000),(p2+1.2,500),(s2,220),(s2+.2,150)],.8,[(p2,17),(s2,5)],2.4,-17,env=[(p2,0),(p2+.6,-6),(p2+1.3,-14),(s2,-19)],xi=.9,rise=.75,spread=PI,beta=2,fin=.01); d.noise('wat',p2+.05,s2+.15,[(40,-2),(90,0),(220,-5),(600,-16),(1800,-36)],-27,env=[(p2,0),(s2,-9)],mod=.5,corr=.7,fout=.1)
    d.hit('air',s2,F.splash(d.sd(),.5,1.5),-26.5,open=-10); d.noise('air',s2,s2+1.3,[(500,-20),(1500,-9),(4000,0),(9000,-2),(16000,-9)],-33,env=[(s2,0),(s2+.3,-7),(s2+1.3,-34)],fin=.01,fout=.3,rate=5,mod=.6,corr=.05)
    # an estuary with nothing on it. The fall we came from dies away behind; then only small water
    d.bub('air',bu+.1,s2+5,[(bu,9000),(s2+2,4000),(s2+5,900)],.4,8,3.2,-27,env=[(bu,0),(s2,-10),(s2+2.5,-22),(s2+5,-40)],az=PI,spread=.35,rear=1500,beta=2,fout=.5,fin=.3,sends=dict(open=-4))
    d.noise('air',bu,E,[(60,-12),(160,0),(320,-1),(700,-9),(2200,-22),(8000,-36)],-44,env=[(bu,2),(s2+3,0),(ld-.8,-4),(ld+.4,-9),(E-.15,-26)],mod=.8,rate=.3,corr=.08,fin=.3,fout=.15); d.bub('air',s2+.6,ld+.6,[(s2+.6,700),(ld-.5,160),(ld+.6,60)],.5,6,2.8,-43,env=[(s2+.6,0),(ld-1.2,-4),(ld-.25,-12),(ld+.6,-20)],beta=5,spread=2.6,fout=.3,fin=.6)
    r=rng(12); x=s2+1.; i=0
    while x<ld-1.0: k=(x-s2)/(ld-s2); d.lap('air',x,-30-6*k+r.uniform(-2.,1.),(-1)**i*r.uniform(.4,1.7),1.2-.3*k,open=-10); x+=r.uniform(.8,1.3)*(1+.7*k); i+=1
    # reeds on the left, one long breath of air through them, then another, smaller
    w=max(3.,ld-s2-.6); gu=lambda t:.95*np.exp(-((t-.24*w)/(.13*w))**2)+.6*np.exp(-((t-.66*w)/(.12*w))**2)+.12; x=F.reeds(w,81,gu); x=x*np.array([1.25,.6]); d.add('air',s2+.7,lp(x,9000,1),-39,open=-8)
    # first one bird, a long way off over the mud. Then a few more
    BIRDS=dict(curlew=(lambda i:F.curlew(70+i,2,1.,i>1),2600,-34),thrush=(lambda i:F.thrush(71+i,3),3400,-39),gull=(lambda i:F.gull(72+i,3),2400,-42),sparrow=(lambda i:F.sparrow(73+i),4200,-42),warbler=(lambda i:F.warbler(74+i,2.2),4200,-42.5))
    for i,j in enumerate(c.all('bird')):
        f,cut,L=BIRDS.get(j.get('kind'),BIRDS['thrush']); x=lp(f(i),cut,1); z=j.get('az',0); n=len(x)
        if j['t']+n/SR>ld-.15: x=x[:max(1,int((ld-.15-j['t'])*SR))]; x=x*sm((len(x)-np.arange(len(x)))/(.12*SR))
        if len(x)>.12*SR: d.add('air',j['t'],x,L+(2.5 if i==0 else 1),'max',az=ctl([(0,z*.95),(n,z*1.05)],np.arange(len(x))),open=0)
    l=c.all('last_drop')[0]; z=l.get('az',.25); d.hit('top',ld,F.drip(3.26/1174.66,5,.005),-28.5,az=z,openT=-6); n=E-ld-.03; x=V.struck('D6',7,2.0,V.WINE,.18,az=z,att=.02,split=.0007,dur=n)*.9; y=V.bowed('D5',n,8,v=6,att=.12,rel=n*.75,det=1.5,grit=.4)*.5; k=min(len(x),len(y)); x[:k]+=y[:k]; d.add('top',ld+.012,x,-37,'max',env=[(ld,0),(ld+.5,-3),(E-.12,-34)],glassT=-6)                         # its ring, as sound
DOOR=dict( # level, size, how long the breath is, room behind, brightness of the opening
 trap=(-19,.8,.65,'trapT',.4),pvc=(-17,1.1,1.,'pvcT',1.1),stack=(-14.5,1.3,1.15,'stackT',.8),clay=(-21,.8,.8,'clayT',.6),trunk=(-15.5,1.5,1.3,'brickT',1.),plant=(-16,1.6,1.1,'deepT',.35),uv=(-20.5,.9,1.,'glassT',.5),dawn=(-16,1.4,1.5,'openT',1.3))
def doors(d): # the skins of water between places: one family of sound
    c=d.c
    for e in c.all('membrane'):
        k=e['to']; L,size,lead,rm,op=DOOR[k]; hold=0.; t0,x,y=V.membrane(d.sd(),score.TONES[k],size,lead,hold,.56 if k=='stack' else 0.,op); g=db(L-momentary(x).max()); x=x*g; y=y*g*(1 if k not in('trap','plant') else .7); x=.55*np.tanh(x/.55); d.add('top',e['t']+t0,x,**({} if k=='stack' else {rm:-13})); y=y*(.36 if k=='stack' else 1); d.add('top',e['t']+t0,y if k not in('trap','plant','uv') else lp(y,2600,1),**{rm:-2})
    t0,x,y=V.membrane(d.sd(),score.TONES['dawn'],1.4,1.,0.,0.,1.9); d.add('top',c.t('burst')+t0,y*db(-14-momentary(x).max()),openT=-2) if not any(e['to']=='dawn' and abs(e['t']-c.t('open'))<.05 for e in c.all('membrane')) else None      # the mouth itself, if its skin hangs elsewhere
def swirl(d,bus,t,lufs,side,quick=1.,big=1.,**sends): # a boil or an eddy going by: a fistful of large bubbles folded under, from ahead of us to behind
    w=.17/quick; x=bubbles(t-2.6*w,t+2.6*w,lambda x:620*quick*np.exp(-((x-t)/w)**2),2.2,16*big,1.9,d.sd(),beta=2.2,xi=.8,rise=.7,az=lambda x:side*(.25+2.4*sm((x-t+2*w)/(4*w))),spread=.35,flutter=.5); d.add(bus,t-2.6*w,edges(x,.03,.1),lufs,'max',**sends)
Desk.note=note; Desk.light=light; Desk.swirl=swirl
SCENES=dict(bowl=bowl,trap=trap,pvc=pvc,stack=stack,clay=clay,trunk=trunk,plant=plant,uv=uv_,dawn=dawn,doors=doors)
# ================================================================ rooms (send names ending in T return to the unfiltered bus)
ROOMS=dict(
 bath=lambda:room({125:.6,250:.8,500:.95,1000:1.05,2000:1.0,4000:.75,8000:.42},1.4,1,pre=.004,early=[(.0052,-5,-.7),(.0074,-6,.6),(.0098,-7,.1),(.0131,-8,-.4),(.0172,-9,.8),(.0216,-11,-.8)],bright=.4),
 bowl=lambda:room({125:.12,250:.2,500:.27,1000:.26,2000:.2,4000:.14,8000:.08},.4,2,pre=.0006,early=[(.0009,-3,-.5),(.0013,-4,.5),(.0019,-5,-.2),(.0026,-7,.4)],hpf=160),
 trap=lambda:room({63:.4,125:.4,250:.45,500:.5,1000:.45,2000:.35,4000:.22,8000:.12},.8,3,pre=.0006,early=[(.0007,-4,0),(.0021,-6,.2)],hpf=60),
 pvc=lambda:room({125:.55,250:.62,500:.55,1000:.45,2000:.36,4000:.24,8000:.13},.95,4,pre=.0009,early=[(.0009,-4,-.4),(.0021,-5,.4),(.0047,-7,-.2),(.0088,-8,.3),(.0147,-10,0)],hpf=110,bright=.25),
 stack=lambda:room({63:1.7,125:1.8,250:1.9,500:1.8,1000:1.6,2000:1.25,4000:.8,8000:.4},2.8,5,pre=.002,early=[(.0009,-5,-.5),(.0114,-8,.6),(.023,-10,-.2),(.036,-11,.5)],hpf=90,bright=.1),
 clay=lambda:room({125:.55,250:.55,500:.5,1000:.42,2000:.3,4000:.17,8000:.09},.9,6,pre=.0012,early=[(.0012,-5,-.3),(.0027,-7,.3)],hpf=100),
 trunk=lambda:room({63:3.2,125:3.2,250:3.0,500:2.6,1000:2.1,2000:1.6,4000:1.0,8000:.5},4.2,12,pre=.007,early=[(.0146*(i+1),-4-1.9*i,(-1)**i*.6) for i in range(8)]+[(.175,-13,.2),(.292,-17,-.3)],hpf=90),
 hall=score.naveIR,
 pipe=lambda:room({63:1.6,125:1.8,250:1.9,500:1.7,1000:1.35,2000:.95,4000:.55,8000:.3},2.4,11,pre=.003,early=[(.0052,-5,-.5),(.0104,-7,.5),(.0157,-9,-.3),(.031,-12,0)],hpf=80),
 deep=lambda:room({63:2.4,125:2.6,250:2.6,500:2.2,1000:1.6,2000:.9,4000:.45},3.2,8,pre=.006,hpf=60,build=.05,bright=-.8),
 glass=lambda:room({250:1.4,500:2.0,1000:2.6,2000:2.8,4000:2.2,8000:1.2},3.4,9,pre=.012,hpf=300,build=.015),
 open=lambda:room({125:1.6,250:2.4,500:3.0,1000:3.0,2000:2.0,4000:1.0,8000:.4},4.,10,pre=.12,hpf=160,build=.25,early=[(.31,-17,-.6),(.52,-20,.7)]))
TRIM=dict(bath=0,bowl=1,trap=-3,pvc=-2,stack=-4,clay=-4,trunk=-3,hall=-3.5,pipe=-3,deep=-5.5,glass=0,open=-9)     # dB on every send of a room: how reverberant each place is overall
# ================================================================ desk to master
def scene(a):
    n,cl=a; t=time.time(); 
    if n=='score': m,s=score.compose(cl); r=m.astype(np.float32)
    else: d=Desk(cl,1+list(SCENES).index(n)); SCENES[n](d); r=d.clips
    pickle.dump(r,open(f'{OUT}/.cache/{n}.pkl','wb'),4); return n,time.time()-t
def dips(c): # gain curves in dB on a 2 ms grid: bed = everything but hero hits, mus = music
    g=np.arange(0,c.dur+4,.002); q=c.t; bed=0*g; mem=0*g; k=lambda a,b,v,f=.03,r=.12: v*sm((g-a)/f)*sm((b+r-g)/r)
    fl=k(q('flap')-.45,q('silence'),-7,.4,.02)+k(q('flap')-.004,q('silence'),-8,.006,.02)      # the flap closes the pipe before it clangs
    for n,v in(('plop',-5),('lever',-4),('shower',-4),('slam',-8),('splash',-5),('plunge',-6),('burst',-3),('plunge2',-5)):
        for e in c.all(n): bed+=k(e['t']-.004,e['t']+.13,v,.006,.12)+(k(e['t']-.055,e['t']-.006,-9,.02,.004) if n!='lever' else 0)     # a hush just before each hit makes it land
    for e in c.all('membrane'): mem+=k(e['t']-1.1,e['t']-.012,-4,.8,.02)+k(e['t']-.30,e['t']-.012,-6,.22,.02)                                                              # the world holds its breath while the skin stretches
    suck=k(q('lip')-.10,q('lip')+.40,-3,.20,.35); hush=k(q('silence')-.05,q('open')-.004,-10,.22,.10); edge=sum(k(e['t']-.31,e['t']-.004,-5,.16,.06) for e in c.all('membrane') if e['to']=='trunk')+0*g      # breaths, never holes: the ride is one move, so its sound may not be cut either
    return g,bed+mem+suck+hush+edge+fl,hush+edge,mem*.6+suck*1.2+edge+k(q('silence'),max(q('burst'),q('open'))+.3,-12,.30,.5)+k(q('lever')-.36,q('lever')+.02,-15,.14,.12)
# scene faders, dB: the last word on the shape of the film's loudness
FADE=[('bowl_drip',0),('plop',0),('surface',-1.5),('lever',-1),('siphon',0),('tip',0),('gulp',-2),('crest',-3),('pvc_in',-1),('shower',-1.5,-.4),('shower',1),('shower',-1,1.6),('lip',-1),('lip',-.5,.6),('slam',-1.5,-2.),('slam',-3.,-.14),('slam',2.,-.01),('slam',1.4,.5),('clay_in',-2),('clay_in',-3,1.2),('mouth',-4,-.9),('mouth',-1),('splash',0),('hall',-1.),('weir',-.5,-2.),('weir',3),('plunge',1),('plunge',-3,1.6),('bars',-1,-.3),('bars',-3.5,1.),('plume',-3.5),('uv',-3,-.2),('uv',-1.5,.6),('lamps_end',0),('gasp',-1,.3),('silence',1.),('open',-3.),('burst',-2.),('surface2',0)]
def main():
    T0=time.time(); c=Clock(); only=sys.argv[sys.argv.index('--only')+1].split(',') if '--only' in sys.argv else None; CD=os.path.join(OUT,'.cache'); os.makedirs(CD,exist_ok=True); names=['score']+list(SCENES); import hashlib; sig=hashlib.md5(repr((c.takes,c.events)).encode()+b''.join(np.nan_to_num(c.tr[k]).tobytes() for k in sorted(c.tr))).hexdigest(); same=os.path.exists(f'{CD}/clock') and open(f'{CD}/clock').read()==sig
    if only and not same: print('the clock has changed since the last render: doing every scene'); only=None
    todo=[n for n in names if not only or n in only or not os.path.exists(f'{CD}/{n}.pkl')]; got={}
    with ProcessPoolExecutor(int(os.environ.get('AUDIO_PROCS',4))) as ex:
        for n,dt in ex.map(scene,[(n,c) for n in todo]): print(f'{n:8s} {dt:5.1f} s',flush=True)
    open(f'{CD}/clock','w').write(sig); pickle.dump(c,open(f'{CD}/clock.pkl','wb'))      # check.py and look.py measure against the clock this mix was made with
    for n in names: got[n]=pickle.load(open(f'{CD}/{n}.pkl','rb'))
    B={}
    for n in SCENES:
        for bus,t0,x,g in got[n]: B.setdefault(bus,Bus(c.dur)).add(t0,x,g)
    N=B['air'].n; Z=len(B['air'].x)
    for bus in [b for b in B if b[0]=='@']: # rooms: convolve only the stretch that has sound in it
        nm=bus[1:].rstrip('T'); x=B[bus].x; k=np.nonzero(np.abs(x).max(1)>1e-7)[0]; 
        if len(k): y=conv(x[k[0]:k[-1]+1],ROOMS[nm]()*db(TRIM[nm])); dst=B['top' if bus[-1]=='T' else 'wat' if nm in('deep','trap') else 'air'].x; m=min(len(y),Z-k[0]); dst[k[0]:k[0]+m]+=y[:m]
    g,bed,still,mus=dips(c); t=np.arange(Z)/SR; sub=np.interp(np.arange(0,c.dur+4,.002),c.ft,np.nan_to_num(c.tr['sub'])); sub=gaussian_filter1d(sub,6); up=np.maximum(0,-np.gradient(sub,.002)); shelf=np.zeros_like(sub); a=0.
    for i in range(len(sub)): a=max(a*np.exp(-.002/.14),min(up[i]/12,1)); shelf[i]=a                                    # +3 dB of sparkle for a moment after coming up
    G=lambda T,y: np.interp(T[:,0],g,y)[:,None]
    air=tvf(B['air'].x,lambda T,f:(lambda u,s: lpH(f,21000*(340/21000)**u,3.5)*db(-22*u)*bell(f,500,.8,4*u)*bell(f,300,.9,-2.5)*(1+(db(3.5*s)-1)*hpH(f,5000,1)))(np.clip(G(T,sub),0,1),G(T,shelf)))
    wat=tvf(B['wat'].x,lambda T,f:(lambda u: lpH(f,700*(3600/700)**u,2.2)*db(-19*(1-u))*bell(f,480,.8,3*u)*bell(f,260,1.,-2.))(np.clip(G(T,sub),0,1)))
    si=np.interp(t,g,sub); air=width(air,1-.8*si); wat=width(wat,.62); top=.7*np.tanh(B['top'].x/.7); fx=(air+wat)*db(np.interp(t,g,bed))[:,None]+top*db(np.interp(t,g,still))[:,None]
    fp=[(c.t(n)+(o[0] if o else 0),v) for n,v,*o in FADE if c.t(n) is not None]; fx=fx[:N]*db(np.interp(t[:N],[p[0] for p in fp],[p[1] for p in fp]))[:,None]; fx*=edges(np.ones(N),.01,.12)[:,None]
    # music: ridden under the effects, place by place
    q=c.t; m=got['score'][:N].astype(float); L=lambda x,a,b: -.691+10*np.log10(np.mean((K(x)[int(a*SR):int(b*SR)]**2).sum(1))+1e-12); K=lambda x,_c={}: _c.setdefault(id(x),kw(x))
    um=(lambda w: tvf(m,lambda T,f: lpH(f,21000*(520/21000)**np.interp(T[:,0],g,w)[:,None],2.5)*db(-2*np.interp(T[:,0],g,w))[:,None]))(np.clip(sub,0,1)*(((g>q('splash'))&(g<q('rise')+.3))|((g>q('plunge2'))&(g<q('surface2')+.3)))); m=um                       # when the lens goes under, so does the orchestra
    # (name, from, to, dB relative to the effects there, or an absolute LUFS, and by how many dB it grows on the way)
    secs=[('bathroom',q('surface')+.9,q('lever')-.4,None,-34.),('maelstrom',q('rim')+1,q('gulp'),-9.5,None),('trap',q('gulp')+.4,q('pvc_in'),-9,None),('pvc',q('pvc_in')+.8,q('lip')-.1,-8.5,None,5),('stack',q('lip')+.9,q('slam')+.2,-8.5,None),('clay',q('clay_in')+1.4,q('mouth')-.8,None,-36.5,4),('hang',q('mouth')+.35,q('splash')-.05,None,-18.),('trunk',q('rise')+.2,q('hall')-.2,-8,None),('hall',q('hall')+.3,q('weir')-.8,-7,None,-3),('weir',q('weir')-.3,q('plunge')-.05,-8.5,None),('deep',q('plunge')+1.4,q('bars')-.5,-5,None),('tank',q('bars')+.6,q('uv')-.3,-8,None),('lamps',q('uv')+.4,q('lamps_end'),-6,None,5),('rush',q('lamps_end')+.1,q('silence')-.05,-8,None,4),('home',q('surface2')+1.4,q('last_drop')-1.2,None,-30.)]; pts=[]; table={}
    for n,a,b,rel,ab,*sl in secs: f,u=L(fx,a,b),L(m,a,b); tgt=f+rel if rel is not None else ab; h=sl[0]/2 if sl else 0; pts+=[(a,tgt-u-h),(b,tgt-u+h)]; table[n]=dict(fx=round(f,1),music=round(tgt,1),under=round(f-tgt,1))
    m*=db(np.interp(np.arange(N)/SR,[p[0] for p in pts],[p[1] for p in pts])+np.interp(np.arange(N)/SR,g,mus))[:,None]; m*=edges(np.ones(N),.01,.10)[:,None]
    def master(x,gain): # low end mono below 90 Hz, rumble filter, one gain, look-ahead limiter
        x=hp(x,28,3); s=(x[:,0]-x[:,1])/2; w=(x[:,0]+x[:,1])/2; s=hp(s,90); return limiter(np.stack([w+s,w-s],1)*db(gain))
    gain=-16-integrated(fx+m)
    for _ in range(2): y,gr=master(fx+m,gain); gain+=-16-integrated(y)
    y,gr=master(fx+m,gain); z,_=master(fx,gain); import soundfile as so
    for n,x in(('film',y),('film_nomusic',z),('music',m*db(gain))): so.write(f'{OUT}/{n}.wav',np.clip(x,-1,1),SR,subtype='PCM_24')
    h=gr[:N//4800*4800].reshape(-1,4800).min(1); print('limiting over 3 dB at',' '.join(f'{i/10:.1f}:{-v:.0f}' for i,v in enumerate(h) if v<-3)); print('master gain %.1f dB, deepest limiting %.1f dB, limited %.1f%% of the time'%(gain,-gr.min(),(gr<-.5).mean()*100)); print(json.dumps(table)); json.dump(dict(gain=gain,limit=float(-gr.min()),music=table),open(f'{OUT}/report.json','w'),indent=1); print(f'{time.time()-T0:.1f} s')
if __name__=='__main__': main()
