"""Water on the camera's front window: a particle film simulated once for the whole film, then ray-traced through per frame.

    G=Glass.simulate(n,events,accel,line)      # cached in cache/post, the same result for the same input
    M=G.window(f,W)                            # what every spot of the window does to the picture (None = dry)
    out=shoot(S,M,...)                         # linear picture seen through it, with the lens' own distortion

Window coordinates: the frame is 960 x 540 units, y down (about 45 units per millimetre on a 21 mm window), whatever the output size.
events: dicts f, kind, k (strength 0..1+), dur (frames), at (x,y in -1..1, y up), spread
    splash   drops thrown at the glass over a few frames (dur default 4)          spray    fine mist for dur frames
    surface  the camera comes up: a full sheet covers the glass and drains        dive     under water: no air, no drops, until surface
    wash     a wall of water slaps over and holds for dur frames, then drains     dry      drops thin out and vanish over dur frames
accel[f]=(x,y,rush): apparent gravity on the glass in g (0,-1 = plain down) and the outward push of rushing air (g at the frame edge)
line[f]=(height,tilt,wave) or None: water level crossing the lens; height -1 bottom .. 1 top of frame, tilt = slope, wave = chop size (0..1)"""
import ctypes as C, numpy as np, os, hashlib, subprocess, math, pickle, inspect
from scipy.ndimage import gaussian_filter
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CACHE=ROOT+'/cache/post'; FW,FH,M=960,540,48; GW,GH=FW+2*M,FH+2*M
def _lib():
    src=ROOT+'/post/lens.cpp'; os.makedirs(CACHE,exist_ok=True); so=f'{CACHE}/liblens-{hashlib.md5(open(src,"rb").read()).hexdigest()[:10]}.dylib'
    if not os.path.exists(so): t=f'{so}.{os.getpid()}'; subprocess.check_call(['clang++','-std=c++17','-O3','-ffast-math','-mcpu=native','-shared','-fPIC','-o',t,src]); os.replace(t,so)
    return C.CDLL(so)
L=_lib(); f_=C.c_float
def F(a): return np.ascontiguousarray(a,np.float32)
def p(a,t=C.c_float): return a.ctypes.data_as(C.POINTER(t))
SIM=dict(film=1.,H=13.,rho0=7.5,k=.08,kn=.09,mu=6.,pe=1.25,pin=.08,damp=.55,decay=.925,gain=10.,cohere=.85,sub=12,slick=.42,spots=2.4,dust=.035)
S0=4.   # rest spacing of the particles
def _tile(seed,sx,sy): # periodic smooth noise over the window, unit variance
    r=np.random.default_rng(seed).standard_normal((GH,GW)); y=np.fft.fftfreq(GH)[:,None]; x=np.fft.rfftfreq(GW)[None]; a=np.fft.irfft2(np.fft.rfft2(r)*np.exp(-2*np.pi**2*((x*sx)**2+(y*sy)**2)),(GH,GW)); return F(a/a.std())
_T={}
def tile(*k):
    if k not in _T: _T[k]=_tile(*k)
    return _T[k]
def _dirt(P): # how hard the glass holds a contact line: mostly slick, with sticky spots of several sizes that keep drops behind
    st=lambda t,a,b: (lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1)); return F(P['slick']*np.exp(.3*tile(12,16,16))+P['spots']*(.6*st(tile(11,4,4),2.2,2.6)+st(tile(13,8,8),1.7,2.2)+st(tile(14,14,14),1.6,2.)))
def waterline(l,f): # window y (down) of the water level per column
    x=(np.arange(GW)+.5-M-FW/2)/(FW/2); h,t,w=(list(l)+[0,.4])[:3] if len(l)<3 else l[:3]; s=f/24*2*np.pi; r=np.random.default_rng(5).uniform(0,6.28,8)
    y=h*FH/2+t*x*FW/2; a=sum(A*np.sin(k*x+sp*s+r[i]+.6*np.sin(.7*k*x-sp*.6*s)) for i,(k,A,sp) in enumerate(((2.1,17,.9),(4.7,-9,-1.4),(9.3,5.,2.1),(17.,2.4,-2.9),(29.,1.1,4.1)))); return F(FH/2-y-a*w)
def _disc(rng,R,asp,ang): # jittered hex patch of particles, slightly squeezed so that it spreads on landing
    s=S0*.86; n=int(R*asp/s)+2; j,i=np.mgrid[-n:n+1,-n:n+1]; q=np.stack([(i+.5*(j&1)).ravel()*s,(j*.866).ravel()*s],1)+rng.normal(0,.3,((2*n+1)**2,2)); a=np.arctan2(q[:,1],q[:,0]*1.); wob=1+.12*np.sin(2*a+rng.uniform(0,6))+.07*np.sin(3*a+rng.uniform(0,6))+.03*np.sin(5*a+rng.uniform(0,6)); u=q/np.array([asp**.5,asp**-.5]); q=q[np.hypot(u[:,0],u[:,1])<R*wob] if R>S0*.7 else np.zeros((1,2)); c,s_=math.cos(ang),math.sin(ang); return q@np.array([[c,s_],[-s_,c]])
def _sheet(rng,mask=None,keep=1.): # full film: hex cover with uneven thickness; keep<1: the window sheds its water at once, only patches of beads stay
    s=S0*.9; j,i=np.mgrid[0:int(GH/s/.866)+1,0:int(GW/s)+1]; q=np.stack([(i+.5*(j&1)).ravel()*s,(j*.866*s).ravel()],1)+rng.normal(0,.35,(j.size,2)); q=q[(q[:,0]<GW-1)&(q[:,1]<GH-1)]; q=q[mask[q[:,1].astype(int),q[:,0].astype(int)]] if mask is not None else q; n=tile(31,38,60)[q[:,1].astype(int),q[:,0].astype(int)]
    if keep<1: k=tile(35,9,9)[q[:,1].astype(int),q[:,0].astype(int)]>np.interp(keep,[0,.1,.3,.6,1],[9,2.1,1.35,.4,-9]); q=q[k]; n=n[k]
    X=np.zeros((len(q),5),np.float32); X[:,:2]=q-M; X[:,4]=np.clip(.88+.10*n,.6,1); return X
CHUNK=192
class Glass:
    """The film on the glass, frame by frame. It is worked out in stretches of CHUNK frames, each stored under a hash of everything up to its end,
    so changing an event only redoes the film from there on, and a still early in the film does not wait for the rest."""
    @staticmethod
    def simulate(n,events,accel=None,line=None,seed=7,par={},log=None,upto=None):
        P={**SIM,**par}; acc=np.tile([0,-1,0],(n,1)).astype(float) if accel is None else np.asarray(accel,float); line=line or [None]*n; ev=[dict(dict(k=1.,dur=None,at=None,spread=.62),**e) for e in events]; cpp=open(ROOT+'/post/lens.cpp').read()
        key=repr((seed,sorted(P.items()),[inspect.getsource(o) for o in (Glass._run,_disc,_sheet,_dirt,_tile,waterline)],cpp[cpp.index('void glass_step'):cpp.index('// particles (weight')])); fn=[]
        for a in range(0,n if upto is None else min(n,upto+1),CHUNK):
            b=min(n,a+CHUNK); key=hashlib.md5((key+repr((a,b,[e for e in ev if a<=int(e['f'])<b],acc[a:b].round(4).tolist(),line[a:b]))).encode()).hexdigest()[:16]; f=f'{CACHE}/glass-{key}.npz'
            if not os.path.exists(f): Glass._run(f,fn[-1] if fn else None,a,b,ev,acc,line,seed,P,log)
            fn.append(f)
        return Glass(fn)
    @staticmethod
    def _run(fn,before,lo,hi,ev,acc,line,seed,P,log):
        dirt=_dirt(P); par=F([P[k] for k in ('H','rho0','k','kn','mu','pe','pin','damp','decay','gain','cohere')]); out=[]; off=[0]; flow=[]; sub=[]
        X,under,q,prev,pour,drying,fl=pickle.loads(np.load(before)['state'].tobytes()) if before else (np.zeros((0,5),np.float32),False,[],None,[],[],np.zeros(2))
        gx,gy=np.meshgrid(np.arange(GW)+.5-M,np.arange(GH)+.5-M)
        for f in range(lo,hi):
            rng=np.random.default_rng([seed,f]); new=[]
            for e in (e for e in ev if int(e['f'])==f):
                k,K,d=e['k'],e['kind'],e['dur']
                if K=='dive': under=True; X=X[:0]; q=[]; pour=[]
                elif K=='surface': under=False; X=_sheet(rng,None,P['film']); X[:,4]*=min(1.,max(.3,k))
                elif K=='wash': under=False; pour.append((f,d or 5,rng.uniform(-.5,.5),e['at']))
                elif K=='dry': drying.append((f,d or 24,k))
                elif K=='splash': # sizes are log-normal: a few fat drops, many small; shapes smear away from the hit
                    m=max(1,int(round(32*k))); c=np.array(e['at'] or (rng.uniform(-.5,.5),rng.uniform(-.7,.1)))*[1,FH/FW]*FW/2*[1,-1]+[FW/2,FH/2]; sp=e['spread']*FW/2
                    got=[]
                    for i in range(m): # one or two fat ones that carry an upside-down picture, then the crowd
                        R=rng.uniform(26,30+16*min(k,1.6)) if i<int(1.7*k) else float(np.clip(rng.lognormal(math.log(13.),.66),2.5,26+16*min(k,1.6))); 
                        for _ in range(6): # keep fat drops apart
                            th=rng.uniform(0,6.283); r=sp*abs(rng.normal(0,.8)); x,y=c[0]+r*math.cos(th),c[1]+r*.75*math.sin(th)
                            if all((x-u)**2+(y-v)**2>(1.25*(R+w))**2 for u,v,w in got): break
                        got.append((x,y,R)); a=1+min(1.2,r/420)*rng.uniform(0,1.1); q.append((f+int((d or 4)*rng.random()**1.6),x,y,R,a,th))
                elif K=='spray':
                    for g in range(f,f+(d or 24)):
                        for _ in range(rng.poisson(5*k)): q.append((g,rng.uniform(-20,FW+20),rng.uniform(-20,FH+20),float(np.clip(rng.lognormal(math.log(3.2),.55),1.,15)),1+.4*rng.random(),rng.uniform(0,6.283)))
            for (_,x,y,R,a,th) in [d for d in q if d[0]<=f]:
                if under: continue
                pts=_disc(rng,R,a,th); D=np.zeros((len(pts),5),np.float32); D[:,:2]=pts+[x,y]; D[:,4]=.15; D[:,2:4]=np.array([math.cos(th),math.sin(th)])*.25*min(R/12,1.5); new.append(D)
                if R>9: # thrown satellites
                    m=rng.integers(2,8); r=R*a**.5*rng.uniform(1.25,2.8,m); t=th+rng.normal(0,.35 if a>1.3 else 1.5,m); D=np.zeros((m,5),np.float32); D[:,0]=x+r*np.cos(t); D[:,1]=y+r*np.sin(t); D[:,4]=.4; new.append(D)
            q=[d for d in q if d[0]>f]
            for (f0,d,sl,at) in pour: # the front crosses the glass in three frames, from below unless told otherwise
                t=(f-f0+1)/3.
                if f-f0<d:
                    v=np.array(at if at else (sl,-1.)); v=v/np.linalg.norm(v)*[1,-1]; s_=-((gx-FW/2)*v[0]+(gy-FH/2)*v[1])/(FH/2); m=s_+.22*tile(33,30,30)<(2.6*t-1.35); X=X[~m[np.clip(X[:,1]+M,0,GH-1).astype(int),np.clip(X[:,0]+M,0,GW-1).astype(int)]]; new.append(_sheet(rng,m))
            pour=[u for u in pour if f-u[0]<u[1]]; l=line[f]; yl=None
            if l is not None:
                under=False; yl=waterline(l,f); pv=np.full(GW,1e9) if prev is None else prev; i=np.clip(X[:,0]+M,0,GW-1).astype(int); X=X[X[:,1]<yl[i]-3]; new=[D[D[:,1]<yl[np.clip(D[:,0]+M,0,GW-1).astype(int)]-3] for D in new]
                if prev is not None: m=(gy<yl[None]-3)&(gy>=pv[None]-3); (new.append(_sheet(rng,m,P['film'])) if m.any() else None) # the level fell: what it leaves on the glass
                if yl.max()<-M: under=True; X=X[:0]; new=[]
            elif prev is not None and prev.min()<0 and not under: X=_sheet(rng,None,P['film']); under=False # table let go of a line that was still up: treat as surfacing
            prev=yl; X=np.concatenate([X]+new)[:70000] if new else X; A=F([acc[f][0],-acc[f][1],acc[f][2]]); fl=fl+A[:2]*P['mu']; flow.append(np.r_[fl,A[:2]*P['mu']])
            for (f0,d,k) in drying:
                if f0<=f<f0+d: X=X[rng.random(len(X))>min(1,1.6*k/max(1,(f0+d-f)))]
            if len(X):
                X=X.copy(); crowd=np.zeros(len(X),np.float32); L.glass_step(len(X),p(X),int(P['sub']),p(A),p(par),p(dirt),p(crowd)); X=X[rng.random(len(X))>P['dust']*(crowd<1.6)*(X[:,4]<.5)]; X=X[(X[:,0]>-M+2)&(X[:,0]<GW-M-2)&(X[:,1]>-M+2)&(X[:,1]<GH-M-2)]; X=X[(rng.random(len(X))>.002)|(X[:,4]>.3)]
            Q=np.zeros((len(X),7),np.uint8); Q[:,5:]=np.clip(X[:,2:4]*P['sub']*2+128,0,255); Q[:,:4]=((X[:,:2]+M)*50).clip(0,65535).astype('<u2').view(np.uint8).reshape(-1,4); Q[:,4]=(X[:,4]*255).clip(0,255); out.append(Q); off.append(off[-1]+len(Q)); sub.append(under)
            if log and (f+1)%96==0: log(f'window water: frame {f+1}, {len(X)} particles')
        ln=[[9e9]*3 if l is None else [float(v) for v in l[:3]]+[0.,.4][len(l)-1:] for l in line[lo:hi]]; t=f'{fn}.{os.getpid()}.npz'
        np.savez(t,d=np.concatenate(out),off=off,flow=np.array(flow),under=sub,line=np.array(ln),state=np.frombuffer(pickle.dumps((X,under,q,prev,pour,drying,fl)),np.uint8)); os.replace(t,fn)
    def __init__(s,fn): s.fn=fn; s.c={}
    def at(s,f): # the stretch that holds frame f, and the place in it
        i=f//CHUNK
        if i not in s.c:
            with np.load(s.fn[i]) as z: s.c={i:{k:z[k] for k in ('d','off','flow','under','line')}}
        return s.c[i],f%CHUNK
    def parts(s,f): c,i=s.at(f); Q=c['d'][c['off'][i]:c['off'][i+1]]; X=np.zeros((len(Q),5),np.float32); X[:,:2]=Q[:,:4].copy().view('<u2').reshape(-1,2)/50.-M; X[:,4]=Q[:,4]/255.; X[:,2:4]=(Q[:,5:].astype(np.float32)-128)/2; return X
    def height(s,f,X=None,ripple=1.): # water thickness on the window, window units
        X=s.parts(f) if X is None else X; c,i=s.at(f); o,v=c['flow'][i,:2],c['flow'][i,2:]
        if not len(X): return None
        cov=np.empty((GH,GW),np.float32); film=cov.copy(); h=cov.copy(); u=np.hypot(X[:,2],X[:,3]); g=X[(u>3)&(X[:,4]<.75)]; w=np.ones(len(X),np.float32)
        if len(g): T=[(k,a) for k,a in ((.3,.7),(.6,.55),(1.,.42),(1.5,.3),(2.1,.2))]; X=np.concatenate([X]+[g-np.c_[g[:,2:4]*k,np.zeros((len(g),3),np.float32)] for k,_ in T]); w=np.concatenate([w]+[np.full(len(g),a,np.float32) for _,a in T])   # a fast drop drags a thinning tail over the glass
        L.splat(len(X),p(F(X)),p(F(w)),f_(9.),f_(3.78),p(cov),p(film)); big=gaussian_filter(np.minimum(cov,1),6.5,mode='constant'); w=np.clip(4*gaussian_filter((big>.75).astype(np.float32),8,mode='constant'),0,1); cov=gaussian_filter(cov,2.4,mode='constant')*(1-w)+big*w*.62; sp=float(np.hypot(*v)); c=.62   # surface tension rounds the outline of anything big
        if sp>1: sm=gaussian_filter(np.minimum(cov,1),5); g=(np.gradient(sm,axis=1)*v[0]+np.gradient(sm,axis=0)*v[1])/sp/.055; c=np.where(g>0,.62+1.5*np.minimum(g,1),.62+.17*np.maximum(g,-1))*(1+.5*np.clip(film*2-.3,0,1))   # contact angle hysteresis
        L.dome(p(cov),f_(.32),f_(44.),f_(.72),p(F(np.broadcast_to(c,cov.shape))),p(h))
        if ripple and film.max()>.08: # running ripples of a thick film: two layers sliding at different speeds along the flow
            w=abs(v[0])/(abs(v[0])+abs(v[1])+1e-6); r=lambda a,k: np.roll(a,(int(o[1]*k)%GH,int(o[0]*k)%GW),(0,1)); t=f*.55
            R=.55*((1-w)*r(tile(21,9,30),2.2)+w*r(tile(22,30,9),2.2))+.6*r(tile(23,17,24),3.1)+.35*(math.cos(t)*r(tile(24,11,13),1.6)+math.sin(t)*r(tile(25,11,13),1.6)); h=np.where(h>0,np.maximum(h+R*gaussian_filter(film,4)**1.5*6.*ripple,.02),0)
        return F(h)
    def window(s,f,W,hfov=100.,men=26.,mag=1.14,ap=9.,N=56,ripple=1.):
        c,i=s.at(f); l=c['line'][i]; hl=l[0]<1e9
        if c['under'][i] and not hl: return None
        h=s.height(f,ripple=ripple)
        if h is None and not hl: return None
        h=np.zeros((GH,GW),np.float32) if h is None else h; ln=waterline(l,f) if hl else np.full(GW,1e9,np.float32)
        G=np.empty((GH,GW,6),np.float32); L.deflect(p(h),p(ln),f_(FW/2/math.tan(math.radians(hfov)/2)),f_(men),f_(mag),f_(ap*1.77/N**.5*W/FW),p(G)); return G
def flatport(line,mag=1.14): return mag if line is None else 1+(mag-1)*math.exp(-max(0.,line[0]-1)*2)   # through a flat window things look closer under water; settles back once well under
class Pyr:
    def __init__(s,S): h,w=S.shape[:2]; s.a=np.empty(int(w*h*3*1.36)+64,np.float32); s.o,s.w,s.h=(np.zeros(9,np.int32) for _ in range(3)); s.n=L.pyr(p(F(S)),w,h,p(s.a),p(s.o,C.c_int),p(s.w,C.c_int),p(s.h,C.c_int)); s.wh=(w,h)
def shoot(S,G=None,U=None,ap=9.,N=56,barrel=.06,ca=.0011,mag=1.,ulod=.6,size=None):
    """S linear picture; G window map or None; U the same picture as seen through water (used below the waterline)"""
    P=Pyr(S); Q=Pyr(U) if U is not None else None; W,H=size or P.wh; O=np.empty((H,W,3),np.float32)
    L.shoot(p(P.a),p(P.o,C.c_int),p(P.w,C.c_int),p(P.h,C.c_int),P.n,p(Q.a) if Q else None,p(G) if G is not None else None,N,f_(ap),f_(barrel),f_(ca),f_(mag),f_(ulod),p(O),W,H); return O
