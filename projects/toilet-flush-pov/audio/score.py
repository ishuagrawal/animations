"""The music: one three-note figure (third, fifth, ninth of whatever key we are in: open, unfinished) carried through the real places of the voyage, each in its own key, and closed only at the very end.
 bathroom   D      felt piano F#4 A4 E5, then again F#4 A4 ... and the lever's CLUNK lands where the E5 should be. Maelstrom: one scale step per half lap.
 trap       D lydian  one held chord under water
 pvc        E      the first full lift: 4/4, tempo chosen so that the lip of the fall is a bar line; figure G#4 B4 F#5; as many bars as the slide needs, thickening, then C maj9 #11 and B11 at the edge
 stack      C# m(maj7 9)  strings slide two octaves; the iron hub rings themselves play the figure E5 G#5 D#6 (mix.py)
 clay       G      a warm floor; the drips play B4 D5 A5 (mix.py)
 trunk      Eb     choir on the hang, G4 Bb4 F5; Cm9, Eb/G, and Ab maj9 #11 as the hall opens; Bb sus over the weir
 plant      F#     the blower is the root of every chord; A#4 C#5 G#5 on bowed glass
 lamps      B D F Ab ... up by minor thirds, one glass note per lamp, ending on A sus = the dominant of home, cut dead
 dawn       D      the piano again: F#4 A4 E5 and at last D5"""
from .voices import *
TONES=dict(trap=('D4','A4','E5','G#5'),pvc=('E4','B4','F#5','G#5'),stack=('C#4','G#4','D#5','E5'),clay=('G3','D4','B4','A5'),trunk=('Eb3','Bb3','F4','G4'),plant=('F#3','C#4','G#4','A#4'),uv=('B4','F#5','C#6','D#6'),dawn=('D4','A4','E5','F#5'))     # what the membranes sing
THIRDS=[('B',('B4','D#5','F#5','C#6')),('D',('D5','F#5','A5','E6')),('F',('F5','A5','C6','G6')),('Ab',('Ab5','C6','Eb6','Bb6')),('A',('A5','D6','E6','B6'))]   # the corridor: root, glass notes
def stairs(uv,ga,si): # when each of the corridor's keys begins: shorter and shorter; the last one, held, starts as we break into the air of the last pipe
    d=np.array([1.,.80,.62,.48]); g=ga if uv+1<ga<si-.6 else uv+.8*(si-uv); return np.append(uv+np.concatenate([[0],np.cumsum(d)])/d.sum()*(g-uv),si)
def hurry(t0,t1,r0,r1,bend=1.25): # beat times from r0 to r1 a second, however long the stretch is
    g=np.arange(t0,t1,.002); n=np.cumsum(r0*(r1/r0)**(((g-t0)/(t1-t0))**bend))*.002; return np.interp(np.arange(int(n[-1])+1),n,g)[::1]
class Score:
    def __init__(s,dur): s.n=int((dur+3)*SR); s.b={k:np.zeros((s.n,2)) for k in('str','lo0','lo1','hi0','hi1','bre','brs','dry','air')}; s.k=0; s.role=''; s.solo=None      # solo: only this part is written (check.py balance)
    def sd(s): s.k+=1; return (77,s.k)
    def put(s,b,t,x,g=1.):
        if s.solo and s.role!=s.solo: return
        i=int(t*SR); x=x[max(0,-i):]; i=max(i,0); m=min(len(x),s.n-i); s.b[b][i:i+m]+=x[:m]*g if m>0 else 0
    def strs(s,note,t0,t1,g=.1,**k): s.put('str',t0,ens(note,t0,t1,s.sd(),**k),g)
    def choir(s,note,t0,t1,g=.1,v=12,att=.7,rel=1.1,vib=20.,det=9.,wid=.9,**k): # half the singers in each of two body sizes
        q=s.sd(); r='lo' if hz(note)<255 else 'hi'
        for b in(0,1): s.put(f'{r}{b}',t0,ens(note,t0,t1,(q,b),v=max(3,v//2),att=att,rel=rel,vib=vib,det=det,wid=wid,kind='cho',**k),g)
        n=int((t1-t0+rel)*SR); t=np.arange(n)/SR; e=sm((t+.05)/att)*sm((n/SR-t)/rel)*(1 if k.get('swell') is None else db(ctl(k['swell'],t0+t))); s.put('bre',t0,rng((q,5)).normal(size=(n,2))*e[:,None],g*.5)
    def pad(s,x,t0,g,env): t=t0+np.arange(len(x))/SR; s.put('air',t0,x*db(ctl(env,t))[:,None]*edges(np.ones(len(x)),.05,.05)[:,None],g)
    def dry(s,t,x,g=1.,b='dry',h=.006): s.put(b,t+rng(s.sd()).normal()*h,x,g)         # h: how human the hand is
    def mix(s,vowel,bright,nave): # the players' bodies and the halls they sit in
        x=tvf(wood(s.b['str']),lambda t,f: lpH(f,ctl(bright,t[:,0])[:,None],1.2)*bell(f,290,1.2,2.5)*bell(f,1250,1.2,-3.)*bell(f,2600,1.5,2.)*hpH(f,48)); y=0.
        for r in('lo','hi'):
            for b,z in((0,.94),(1,1.07)): y=y+tvf(s.b[f'{r}{b}'],lambda t,f:(lambda u:throat(f,u,r,z))(ctl(vowel,t[:,0])[:,None]))
        y=y*1.5+tvf(s.b['bre'],lambda t,f: throat(f,ctl(vowel,t[:,0])[:,None],'hi')*hpH(f,600))*.12; d=s.b['dry']; h=s.b['brs']; a=s.b['air']; m=s.n; t=np.arange(m)/SR; N=np.clip(ctl(nave,t),0,1)[:,None]; send=x*.55+y*.8+d*.55+h*.6+a*.5
        return x*.55+y*.42+d*.85+h*.5+a*.85+conv(send*(1-N),hall())[:m]*.75+conv(send*N,naveIR())[:m]*.95
def hall(): return room({125:2.8,250:2.9,500:2.8,1000:2.5,2000:2.0,4000:1.3,8000:.7},3.8,901,pre=.022,build=.03,hpf=110,early=[(.011,-8,-.6),(.019,-9,.7),(.027,-11,.2),(.041,-13,-.3)])
def naveIR(): return room({63:5.2,125:5.8,250:6.0,500:5.6,1000:4.6,2000:3.3,4000:2.0,8000:1.0},7.,903,pre=.045,build=.07,hpf=100,bright=-.3,early=[(.038,-12,-.7),(.061,-13,.7),(.093,-15,.2)])
def compose(c,solo=None):
    s=Score(c.dur); s.solo=solo; q=c.t; sf,lev,rim,sip,gu,cr,pv,lip,sl,cl,mo,sp,ri,ha,we,pg,ba,uv,le,si,bu,p2,s2,ld=[q(k) for k in('surface','lever','rim','siphon','gulp','crest','pvc_in','lip','slam','clay_in','mouth','splash','rise','hall','weir','plunge','bars','uv','lamps_end','silence','burst','plunge2','surface2','last_drop')]; r=rng(31); J=lambda a=.02: 1+r.normal()*a
    # ---------------- 1. the lagoon: the question
    M=('F#4','A4','E5'); a=sf+.95; P=lambda n,t,v,p=0.,d=5.,h=.012: s.dry(t,piano(n,s.sd(),v,p,d),1.,h=h); P(M[0],a,.36,-.15); P('D3',a+.01,.17,-.3); P(M[1],a+.64,.33,.05); P(M[2],a+1.36,.38,.15)
    h0,h1=a+1.2,lev-1.0
    if h1-h0>1.5: [s.put('air',h0+.3*i,bowed(n,h1-h0,s.sd(),v=8,att=1.6,rel=1.5,det=3),g) for i,(n,g) in enumerate((('A5',.018),('E6',.012),('F#6',.006)))]            # the seat, a halo far above
    st=np.clip((lev-a-2.)/2.2,.35,.68); P(M[0],lev-2*st,.31,-.15,h=.004); P(M[1],lev-st,.33,.05,h=.002)
    # ---------------- 2. the maelstrom: one step up the scale at every half lap
    t=np.linspace(rim,gu,2000); az=c.at('az',t)/np.pi; steps=['D3','E3','F#3','A3','B3','D4','E4','F#4','G#4','A4']; sw=[(rim,-26),(sip,-9),(gu-.05,0),(gu+.05,-60)]
    for n,g in(('D2',.15),('A2',.11),('D1',.05)): s.strs(n,rim+.3,gu,g,att=1.5,rel=.12,trem=8.5,swell=sw,vib=4,wid=.4,v=10)
    ts=[rim+.5]+[float(np.interp(k,az,t)) for k in range(1,int(az.max())+1)]+[gu]
    for i in range(len(ts)-1):
        n=steps[min(i,9)]; s.strs(n,ts[i],ts[i+1],.12,att=.12 if i>2 else .5,rel=.10,v=10,swell=sw,pan=np.clip(-.2+.1*i,-.4,.4),trem=8.5 if i<3 else 0)
        if i>2: s.put('brs',ts[i],horn(n,ts[i],ts[i+1],s.sd(),.4+.08*i,att=.10,rel=.12,swell=sw),.07)
    for i,x in enumerate(gu-np.cumsum(.085+.045*np.arange(14)/3)[::-1]):
        if x>rim: s.dry(x,drum(s.sd(),.10+.032*i,73.4,.7))
    # ---------------- 3. trap: a lydian chord seen through moving water
    e=pv+.35; T=e-gu+.2; x=warm([('D3',.7),('A3',.8),'E4','G#4',('C#5',.7),('E5',.4)],T,s.sd(),1.25,2600,bw=10)+.6*choirpad(['A4','C#5','E5'],T,s.sd(),.25); t=np.arange(len(x))/SR; d=.0011+.0009*np.sin(TAU*(.35*t+.10*t*t)); x=x+.85*np.stack([frac(x[:,0],d*SR),frac(x[:,1],(.0022-d)*SR)],1)
    s.pad(x,gu+.02,.55,[(gu,-30),(cr,-5),(cr+.35,2),(pv-.1,3),(e,-25)])
    # ---------------- 4. pvc: first full lift
    beats=4*max(2,round((lip-pv)*2.05/4)); B=(lip-pv)/beats; bars=beats//4; s.tempo=60/B
    CH=dict(E=('E2',('B2','E3','G#3','B3','F#4'),('E5','B4','G#5','F#5'),[(1.5,4,'G#4')]), BD=('D#2',('B2','F#3','B3','D#4','F#4'),('D#5','B4','F#5','B5'),[(0,1.5,'B4'),(1.5,4,'F#5')]), Cm=('C#2',('G#2','E3','B3','D#4','G#4'),('E5','B4','D#5','G#5'),[(0,1,'E5'),(1,2,'D#5'),(2,4,'G#5')]), A=('A1',('A2','E3','C#4','G#4','B4'),('E5','C#5','G#5','B5'),[(0,1,'C#5'),(1,2,'E5'),(2,4,'B5')]), Es=('G#1',('B2','E3','B3','E4','F#4'),('E5','B4','F#5','G#5'),[(0,2,'G#5'),(2,4,'F#5')]), Fm=('F#1',('C#3','E3','A3','E4','G#4'),('C#5','A4','E5','G#5'),[(0,2,'A5'),(2,4,'G#5')]), C=('C2',('G2','E3','B3','D4','F#4'),('E5','B4','F#5','G5'),[(0,2,'G5'),(2,3,'F#5'),(3,4,'E5')]), B=('B1',('F#2','A3','C#4','E4'),('C#5','A4','E5','F#5'),[(0,2,'F#5'),(2,4,'A5')]))
    seq=((['E','BD','Cm','A','Es','Fm','E','A']*4)[:max(bars-2,0)]+['C','B'])[-bars:] if bars!=3 else ['E','C','B']          # any length of slide
    for b,k in enumerate(seq):
        t0=pv+b*4*B; t1=t0+4*B; R,mid,arp,mel=CH[k]; u=b/max(bars-1,1); last=b==bars-1; rl=.09 if last else .55
        s.role='bass'
        for n,g in((R,.115),(hz(R)*2,.075)): s.strs(n,t0,t1,g*(.8+.4*u),att=.18 if b else .6,rel=rl,v=9,vib=4,wid=.3)
        s.role='chord'
        for i,n in enumerate(mid): s.strs(n,t0,t1,.034*(.6+.7*u),att=.35,rel=rl,v=10,pan=(-1)**i*.35)
        for i,n in enumerate(mid[2:]): s.choir(n,t0,t1,.036*(.7+.5*u),v=10,att=.45,rel=rl+.1) if b>=1 else None
        s.role='tune'
        for x,y,n in mel: # the tune: violins in two octaves, horns under them, a few voices on top
            a_,e_=t0+x*B,t0+y*B; s.strs(n,a_,e_,.086,att=.16,rel=rl if last else .30,v=14,pan=-.3,vib=14); s.strs(hz(n)*2,a_,e_,.050*np.clip(2*u,.15,1.2),att=.2,rel=rl if last else .3,v=12,pan=-.35,vib=14); s.put('brs',a_,horn(hz(n)/2,a_,e_,s.sd(),.6+.75*u,att=.14,rel=rl if last else .35),.13*np.clip(.35+1.2*u,0,1.25)); s.choir(n,a_,e_,.05,v=10,att=.2,rel=rl if last else .4) if b>=2 else None
        s.role='pulse'
        for e_ in range(8): # pulse: low bows
            v=(.60,.30,.42,.50,.52,.30,.46,.38)[e_]*(.7+.4*u)*J(.06)
            if b or e_>=2: s.dry(t0+e_*B/2,spic(R if e_%4!=3 else hz(R)*1.5,s.sd(),v,-.2,.15),1.9,h=.005)
        s.role='harp'
        for e_ in range(16): # harp, tumbling through the chord
            o=(0,1,2,3,0,2,1,3,2,3,1,2,3,2,1,0)[e_]; n=hz(arp[o])*(1 if e_%8<5 else 2)*(.5 if b==0 else 1); s.dry(t0+e_*B/4,pluck(n,s.sd(),(.36 if e_%4==0 else .22)*(.75+.35*u)*J(.08),2.4,pan=.35*np.sin(e_*1.3+b)),1.15,h=.006)
            s.dry(t0+e_*B/4,pan2(tick(6500,14000,5 if e_%4==2 else 2.5,s.sd()),.3*(-1)**e_),(.085 if e_%4==2 else .035)*(b>0),h=.004)
        s.role='drum'
        for x,v in((0,.55),(1.5,.30),(2.5,.24),(3,.34)): s.dry(t0+x*B,drum(s.sd(),v*(.6+.5*u)*J(.05),61),1.75 if b else (1.4 if x==0 else 0))
    s.role='air'; T=lip-pv+.5; x=padsyn([(hz(n)*o,g) for n,g in(('E6',1),('B6',.7),('F#6',.7),('B5',.5)) for o in(1,2)],T,s.sd(),16,corr=.05); t=np.arange(len(x))/SR; fl=sum(np.exp(-((pv+t-e_['t'])/.42)**2) for e_ in c.all('light')); s.put('air',pv,x*(sm(t/1.5)*sm((T-.35-t)/.25)*(.35+.9*np.clip(fl,0,1)))[:,None],.26)
    [s.dry(lip-B+i*B/4,spic('B1',s.sd(),.35+.13*i,0,.09),2.) for i in range(4)]; s.dry(lip-B/2,drum(s.sd(),.4,61),2.2); s.dry(lip-B/4,drum(s.sd(),.5,61),2.2)
    s.role=''
    # ---------------- 5. the fall: two octaves down, a pulse that hurries, voices opening, one hit
    a=lip+.55; sw=[(lip,-16),(a+.5*(sl-a),-7),(sl-.08,4)]
    for x,y,g,p in(('G#4','C#3',.05,-.4),('E4','A2',.05,.4),('C#4','C#2',.07,0),('D#5','G#3',.03,.2)): s.strs(x,a,sl-.02,g,att=1.2,rel=.08,to=y,trem=9,swell=sw,pan=p,v=12)
    s.strs('C#2',a,sl-.02,.13,att=1.5,rel=.06,vib=3,swell=sw,v=10); [s.choir(n,a+.45*(sl-a),sl-.02,.075,att=1.8,rel=.07,swell=sw,v=12) for n in('C#4','G#4','C5','D#5')]
    [s.dry(x,drum(s.sd(),(.20+.52*((x-lip)/(sl-lip))**1.3)*(1 if i%2==0 else .72)*J(.06),69.3/1.1)) for i,x in enumerate(hurry(lip+1.1,sl-.12,1.45,6.4))]
    s.dry(sl,drum(s.sd(),1.25,51.9,1.3),h=0); s.dry(sl+.02,drum(s.sd(),.8,69.3),h=0); [s.strs(n,sl+.02,sl+.5,.12,att=.03,rel=1.3,v=10,vib=5) for n in('C#2','G#2','C#1')]
    # ---------------- 6. clay: a warm floor to stand on
    a=sl+.9; e=mo-.05; T=e-a+.6; s.pad(warm([('G1',.8),('G2',1),('D3',.9),('B3',.45),('F#4',.28),('A4',.16)],T,s.sd(),1.7,900,bw=9),a,.62,lambda t: ctl([(a,-34),(cl+1.2,-1),(e-1.4,0),(e-.1,4),(e+.5,-34)],t)+2.6*np.sin(TAU*(t-cl)/3.9)); s.pad(choirpad(['D4','B4','F#5'],T,s.sd(),.1,bw=17),a,.16,lambda t: ctl([(a,-40),(cl+2,-3),(e-.4,3),(e+.5,-40)],t)+3.5*np.sin(TAU*(t-cl)/3.9-1.3))
    s.put('air',cl+2.0,bowed('D5',max(mo-cl-2.8,1.5),s.sd(),v=6,att=1.8,rel=1.6),.028); s.strs('G2',a,e,.05,att=2.,rel=.5,v=8,vib=3,wid=.3); s.strs('Eb2',mo-2.0,mo+.1,.10,att=1.9,rel=.3,v=10,vib=2,swell=[(mo-2,-14),(mo,2)])          # the floor drops a third just before the wall opens
    # ---------------- 7. the trunk: awe
    h1=float(np.clip(ha,ri+2.,we-1.6)) if we-ri>4 else ri+.6*(we-ri); m1=ri+.52*(h1-ri); X=[mo-.02,ri,m1,h1,we,pg]; V=[('Eb1',('Bb2','Eb3','G3'),('Bb3','F4','G4','Bb4')),('C2',('G2','Eb3','Bb3'),('Bb3','D4','G4')),('G1',('Eb2','Bb2','G3'),('Bb3','Eb4','G4')),('Ab1',('Eb2','C3','G3'),('C4','D4','G4','Bb4')),('Bb1',('F2','Bb2','Eb3'),('Eb4','F4','C5'))]     # the bass climbs G, Ab, Bb: the hall opens on the Ab
    for i,(b,lo,hi) in enumerate(V):
        s.role='bass'; a,e=X[i],X[i+1]; A=.45 if i==0 else .7; z={0:[(a,-9),(sp-.25,3),(sp+.1,0),(e,-2)],4:[(a,-2),(e-.1,5),(e+.01,5),(e+.2,-30)]}.get(i); rl=.25 if i==4 else 1.; [s.strs(n,a,e,g,att=A*.8,rel=rl,v=9,vib=3,wid=.3,swell=z) for n,g in((b,.15),(hz(b)*2,.10))]
        s.role='chord'
        for n in lo: s.strs(n,a,e,.06,att=A,rel=rl,v=9,pan=.3,swell=z); s.choir(n,a,e,.12,v=12,att=A,rel=rl,vib=13,swell=z)
        for n in hi: s.choir(n,a,e,.13,v=14,att=A*1.1,rel=rl,swell=z); s.strs(n,a,e,.030,att=A*1.2,rel=rl,v=9,pan=-.4,swell=z)
        s.pad(choirpad(list(lo[1:])+list(hi),e-a+rl+.3,s.sd(),.8,bw=17),a,.40,[(a,-30),(a+A,-1),(e-.1,0),(e+rl,-34)] if i not in(0,4) else [(a,-24),(a+.7*(e-a) if i==0 else a+.3,0),(e,1),(e+rl,-34)])
    h=(sp-mo)/3; s.role='tune'
    for n,a,e,g in(('G4',mo+.02,mo+h,.9),('Bb4',mo+h,mo+2*h,1.),('F5',mo+2*h,ri+.2,1.2),('Eb5',ri+.2,ri+.55*(m1-ri),.8),('D5',ri+.55*(m1-ri),m1,.8),('Bb4',m1,m1+.5*(h1-m1),.8),('Eb5',m1+.5*(h1-m1),h1,.9),('G5',h1,h1+.62*(we-h1),1.15),('F5',h1+.62*(we-h1),we-.1,.95),('Bb5',we-.1,pg,1.25)): rl=.2 if e==pg else .5; s.choir(n,a,e,.17*g,v=14,att=.30,rel=rl,vib=24,wid=.6); s.strs(n,a,e,.050*g,att=.35,rel=rl,v=12,pan=-.3)
    s.role='drum'; s.dry(mo+.03,drum(s.sd(),.7,38.9*1.5,1.5),h=0); s.dry(sp,drum(s.sd(),1.0,58.3,1.4),h=0); s.dry(h1,drum(s.sd(),.62,51.9,1.5),h=0); s.dry(we,drum(s.sd(),.8,58.3,1.2),h=0); s.dry(pg,drum(s.sd(),1.1,46.2,1.4),h=0); x=ri+.6
    while x<we-.5: s.put('dry',x,heart(77.8/2*(1.5 if x>h1 else 1),s.sd(),.30)); x+=1.55*J(.01)
    s.role=''
    # ---------------- 8. the works under water: the blower is the bass player, so the music stays above it and never hurries
    Y=[pg+.45,ba+.1,ba+.1+(uv-ba)*.52,uv+.15]; Q=[(('F#1',.9),('C#2',.8),('F#2',.9),('C#3',.8),('A#3',.5),('F4',.28),('G#4',.22)),(('D2',1),('A2',.8),('F#3',.8),('C#4',.5),('E4',.4),('G#4',.24)),(('B1',1),('F#2',.9),('D#3',.7),('G#3',.5),('C#4',.45),('F#4',.35))]; O=[('A#3','C#4','G#4'),('A3','C#4','G#4'),('G#3','D#4','F#4')]
    for i in range(3): a,e=Y[i]-.3,Y[i+1]+.7; T=e-a; k=[(a,-32),(a+1.3,0),(e-1.3,0),(e,-34)]; s.pad(warm(list(Q[i]),T,s.sd(),1.6,1000 if i==0 else 1500,bw=12),a,.60,k); s.pad(choirpad(O[i],T,s.sd(),.15+.1*i,bw=18),a,.20,k); [s.choir(n,a+.2,e-.9,.045,v=8,att=1.6,rel=1.4,vib=14) for n in O[i][1:]]
    g=min(1.25,(uv-ba-1.2)/3.6); [s.put('air',ba+.5+i*g,bowed(n,g*(1.9 if i<2 else 2.6),s.sd(),v=7,att=.5,rel=.9,az=p),v_) for i,(n,p,v_) in enumerate((('A#4',-.4,.125),('C#5',.3,.125),('G#5',0,.115)))]
    x=pg+1.9
    while x<uv-.3: s.put('dry',x,heart(46.25,s.sd(),.44)); x+=1.30*J(.012)
    # ---------------- 9. the lamps: keys climbing by minor thirds, one glass note for every lamp
    Z=stairs(uv,q('gasp'),si); lam=[e_['t'] for e_ in c.all('lamp') if uv-.2<e_['t']<si-.03]; x=lam[-1] if lam else uv
    while x<si-.05: x+=max(.052,.10-.05*(x-le)/max(si-le,.1)); lam.append(x)
    for i,x in enumerate(lam[:-1]):
        k=int(np.clip(np.searchsorted(Z,x,'right')-1,0,4)); n=THIRDS[k][1]; u=(x-uv)/(si-uv); o=(0,2,1,3,2,0,3,1)[i%8]; m=min(1.,.35+.65*(1-u)); s.dry(x,struck(hz(n[o])*(1 if i%16<11 else 2),s.sd(),2.4*m,WINE,.34+.4*u,az=.9*np.sin(i*2.4),dur=2.2*m),(.19+.13*u)*J(.08),b='air',h=.002)
    for k,(R,n) in enumerate(THIRDS):
        a,e=Z[k],Z[k+1]; lst=k==4; rl=.02 if lst else .3; f=[hz(y) for y in n]; sw=[(uv,-13),(uv+.5*(si-uv),-6),(si-.05,5)]; b=hz(R+'2') if R!='Ab' and R!='A' else hz(R+'1')*2
        for m,g in((b/2,.13),(b,.11),(b*1.5,.05)): s.strs(m,a,e,g,att=.25,rel=rl,v=9,vib=4,swell=sw,wid=.35)
        for i,y in enumerate(f[:4]): s.strs(y/2,a,e,.05,att=.25,rel=rl,v=10,trem=11,swell=sw,pan=(-1)**i*.5); s.choir(y/2,a,e,.075,v=10,att=.3,rel=rl,swell=sw)
        s.put('air',a,bowed(f[-1],e-a+rl,s.sd(),v=6,att=.25,rel=max(rl,.03))*db(ctl(sw,a+np.arange(int((e-a+rl)*SR))/SR))[:,None],.05)
    [s.dry(x,drum(s.sd(),(.16+.60*((x-uv)/(si-uv))**1.4)*(1 if i%2==0 else .7)*J(.06),55),.75) for i,x in enumerate(hurry(uv+.42*(si-uv),si-.08,1.6,7.2))]
    # ---------------- 10. home
    a=p2+.35; b=s2-.1; e=ld-.35; sw=[(a,-22),(s2,-9),(s2+2.2,0),(ld-2.0,0),(ld-.45,-15),(ld+.4,-30)]; T=c.dur-a
    s.pad(warm([('D2',1),('A2',.8),('D3',.8),('F#3',.55),('A3',.5),('E4',.3),('F#4',.25),('A4',.14)],T,s.sd(),1.55,1300,bw=10),a,.50,sw); s.pad(choirpad(['D3','A3','F#4','A4'],T,s.sd(),.45,bw=16),a,.20,sw)
    for n,g in(('D2',.10),('A2',.07),('D3',.05),('F#3',.045),('A3',.045),('E4',.035),('F#4',.03)): s.strs(n,b,e,g,att=2.4,rel=1.2,v=11,vib=6,swell=sw,pan=r.uniform(-.4,.4))
    for n in('D3','A3','D4','F#4'): s.choir(n,b+.5,e,.075,v=12,att=2.6,rel=1.3,vib=15,swell=sw)
    m=s2+2.15; g=min(1.,(ld-1.5-m)/2.9); P=lambda n,t,v,p=0.,d=6.: s.dry(t,piano(n,s.sd(),v,p,d),2.1,h=.012); P(M[0],m,.50,-.15); P('D2',m+.01,.24,-.2); P(M[1],m+.80*g,.47,.05); P(M[2],m+1.68*g,.55,.15)
    D=m+2.85*g; P('D5',D,.52,.0,6); P('D2',D+.01,.34,-.25,6); P('A3',D+.02,.24,-.1,6); P('F#4',D+.03,.22,.15,6); s.choir('E5',m+1.7*g,D+.05,.055,v=12,att=.7,rel=.35,swell=sw); s.choir('D5',D-.02,e,.075,v=14,att=.35,rel=1.3,swell=sw); s.strs('D5',D,e,.030,att=.4,rel=1.2,v=12,swell=sw)     # the ninth falls to the root: the answer to the bathroom
    s.home=D
    vowel=[(0,0),(pv,.45),(pv+4*B*2,.75),(lip,.95),(lip+.4,.1),(sl,.9),(cl,.1),(mo-.05,.25),(sp-.3,1),(m1,.8),(h1+.4,1),(we,1),(pg,.9),(pg+.5,.05),(uv,.15),(si,.95),(p2,.1),(s2+2,.45),(D,.6),(ld,.2)]
    bright=[(0,900),(rim,600),(gu,2400),(pv,3000),(pv+4*B,4600),(lip,6200),(sl,2600),(cl,1100),(mo-.05,900),(sp,3800),(m1,2700),(h1+.5,4200),(pg-.1,5000),(pg+.1,350),(ba,500),(uv,800),(si,5500),(p2,700),(s2,900),(s2+2.5,2100),(ld,900)]
    return s.mix(vowel,bright,[(mo-.06,0),(mo,1),(pg+.4,1),(pg+1.2,0)])[:int(c.dur*SR)],s
