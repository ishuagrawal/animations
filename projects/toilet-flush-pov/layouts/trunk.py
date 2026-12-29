"""The brick trunk sewer and the storm-water hall: plan, current, waves, foam, ride and simulations. Pure numpy; the set and the take read everything from here.
Local frame: x downstream (0 = headwall with our clay pipe), y to the left, z up, z=0 = still water at the headwall. W() maps local -> world (the pipes layout's world), so the clay pipe joins exactly.
  .venv/bin/python layouts/trunk.py jet       fine simulation of the stream leaving the clay pipe      -> cache/trunk/jet
  .venv/bin/python layouts/trunk.py splash    stream and rider hitting the river                         -> cache/trunk/splash
  .venv/bin/python layouts/trunk.py bake      standing waves, camera, advected foam                      -> cache/trunk/bake"""
import os, sys, math, numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[ROOT] if ROOT not in sys.path else []
import layouts.pipes as P
C=ROOT+'/cache/trunk'; G=9.81; NF=336
# ------------------------------------------------------------------ plan (metres)
TX=19.; RT=2.85; TSPR=1.70                                              # trunk sewer: length, half width = radius of the round crown, springing above the water (crown 4.55 m above it)
LEDGE=dict(y=2.28,z=.42)                                                # walkway on the left: inner edge, height above the water
BAY=7.0; PW=.60; HSPR=6.0; HR=BAY/2-PW; NY=5; PX=[TX+BAY/2+BAY*i for i in range(6)]; PY=[BAY*(j-NY+.5) for j in range(2*NY)]; X1=TX+BAY*6     # hall: bay, half thickness of a pier, springing above the water, radius of its round arches, piers along x and across
LIP=40.; POOLD=4.4                                                      # overflow weir and its drop
MOUTH=np.array([.34,.95,1.80]); AZ=14.                                  # clay pipe mouth (centre), angle between pipe and trunk
_c,_T,_,_=P.path.frame(P.LEN); _a=np.radians(np.degrees(np.arctan2(_T[1],_T[0]))+AZ); RM=np.array([[np.cos(_a),-np.sin(_a),0],[np.sin(_a),np.cos(_a),0],[0,0,1.]]); OR=_c-RM@MOUTH
def W(p): return np.asarray(p,float)@RM.T+OR
def V(v): return np.asarray(v,float)@RM.T
PT=_T@RM                                                                # pipe direction in the local frame
INLETS=[(6.6,-1,.62,1.25),(11.0,1,.50,1.55),(14.4,-1,.70,1.35)]          # round side inlets that pour into the trunk: x, side (+1 left), radius, height of their floor over the water
# ------------------------------------------------------------------ the current: energy keeps the books, the surface drops as the water hurries
from numpy import interp
_ux=np.arange(-3,LIP+40,.05); _uk=np.array([[-3,.35],[0,.5],[1.2,1.5],[3,2.9],[8,4.2],[15,4.9],[22,4.75],[31,5.0],[LIP-1,6.3],[LIP,6.5],[LIP+40,6.5]])
def _smooth(a,s): k=np.exp(-.5*(np.arange(-4*s,4*s+1)/s)**2); k/=k.sum(); return np.convolve(np.pad(a,4*s,'edge'),k,'valid')
_uu=_smooth(interp(_ux,_uk[:,0],_uk[:,1]),24); _lv=-(_uu**2-_uu[60]**2)/(2*G)*.72; _uu[_ux>LIP]=_uu[np.searchsorted(_ux,LIP)]
def U(x): return interp(x,_ux,_uu)
ULIP=float(U(LIP)); ZLIP=float(interp(LIP,_ux,_lv)); POOL=ZLIP-POOLD; TF=math.sqrt(2*POOLD/G)
def level(x): # mean water surface: draws down along the nave, then the free nappe, then the black pool
    x=np.asarray(x,float); s=np.maximum(x-LIP,0)/ULIP; sl=float((interp(LIP-.05,_ux,_lv)-interp(LIP-.45,_ux,_lv))/.4); return np.where(x<LIP,interp(x,_ux,_lv),np.maximum(ZLIP+sl*(x-LIP)*np.exp(-s*1.)-.5*G*s*s,POOL))
XPOOL=float(np.linspace(LIP,LIP+20,4000)[np.argmax(level(np.linspace(LIP,LIP+20,4000))<=POOL+1e-6)])  # where the nappe meets the pool
HZ=float(level(TX+1.))                                                  # the hall is measured from the water at its door
def tz(x): return level(np.clip(x,0,TX+1.))                             # the sewer falls with its river
CROWNT=TSPR+RT; HCROWN=HSPR+HR+.14
VEIL=dict(x=TX+.32,y0=-2.75,y1=2.75,z=HZ+4.75)                           # seepage falling from the arch at the end of the sewer: the door of the hall
_s=lambda v:np.array(v,float)/np.linalg.norm(v)
SUN=_s([-.30,.31,-.90])                                                 # travel of the last sunlight
GOLD=(1.,.64,.27); DEEP=(1.,.52,.18); AMBER=(1.,.56,.21); CYAN=(.36,.82,.96); ROSE=(1.,.47,.49); DUSK=(.46,.68,1.); HEAD=(1.,.88,.68)
# every opening above us: centre (x,y) at the crown, half size across the slots (a) and along them (b), slots stacked along 'x' or 'y', where its light lands (dx,dy from the opening), distance of the lamp above it (big = sun), colour, light, brightness of its shaft in the mist
GRATES=[dict(x=3.0,y=-.80,a=.50,b=.32,ax='y',d=SUN,D=60.,c=GOLD,e=1.20,s=.62),
        dict(x=7.4,y=-.55,a=.45,b=.60,ax='y',d=SUN,D=60.,c=DEEP,e=1.,s=.48),
        dict(x=11.9,y=.35,a=.42,b=.60,ax='y',d=_s([-.10,-.22,-1]),D=4.2,c=AMBER,e=1.,s=.9),
        dict(x=14.9,y=-.30,a=.45,b=.58,ax='y',d=_s([-.12,.30,-1]),D=4.2,c=CYAN,e=.85,s=.85),
        dict(x=17.4,y=.40,a=.42,b=.55,ax='y',d=_s([-.06,-.34,-1]),D=4.2,c=ROSE,e=.28,s=.42)]
_hb=lambda i,j:(TX+BAY*i,BAY*j)                                    # centre of hall bay i (along), j (across)
for (i,j),ax,d,c,e,s_ in [((1,1),'y',[-.10,-.12,-1],ROSE,.8,.8),((1,-1),'y',[-.10,.16,-1],CYAN,1.1,1.),((1,-2),'y',[-.05,.2,-1],AMBER,1.2,1.),((2,0),'y',[-.20,.10,-1],AMBER,1.1,.55),((2,2),'y',[-.1,-.2,-1],CYAN,1.2,1.),((2,-2),'y',[-.1,.2,-1],ROSE,1.1,1.),((3,1),'y',[-.1,-.12,-1],CYAN,1.2,1.),((3,-1),'y',[-.1,.12,-1],AMBER,1.2,1.),((4,0),'y',[-.12,.0,-1],DUSK,.55,1.5),((4,-2),'y',[-.12,.0,-1],CYAN,1.4,1.2),((4,2),'y',[-.12,.0,-1],AMBER,1.6,1.2)]:
    x_,y_=_hb(i,j); GRATES.append(dict(x=x_,y=y_,a=.62,b=.62,ax=ax,d=_s(d),D=5.,c=c,e=e,s=s_,hall=True))
CAR=dict(g=3,f0=0,f1=0)                                                 # headlights sweep across this grate; frames are set by the bake
FALLS=[(TX+BAY*1.,-BAY*.5,1.3,0.),(TX+BAY*1.5,BAY*1.,0.,1.4),(TX+BAY*2.,BAY*.5,1.3,0.),(TX+BAY*2.5,-BAY*1.,0.,1.4),(TX+BAY*1.,BAY*1.5,1.3,0.),(TX+BAY*2.,-BAY*1.5,1.4,0.)]     # streams from cracked arches of the hall: centre, half widths
# ------------------------------------------------------------------ the rider
V0=1.28; S0=.30; XB=MOUTH+PT*(-S0)+np.array([0,0,-.012]); T_AIR=S0/V0
def ballistic(t): a=np.maximum(np.asarray(t,float)-T_AIR,0)[...,None]; s=np.asarray(t,float)[...,None]*V0; g=np.array([0,0,-G]); return XB+PT*s+.5*g*a*a,PT*V0+g*a
T_HIT=T_AIR+float((PT[2]*V0+math.sqrt((PT[2]*V0)**2+2*G*(XB[2]+PT[2]*S0)))/G); HIT=ballistic(T_HIT)[0]
def rate(t,x=0): # film seconds run slower than real ones: hang in the air, bloom of the splash, real time on the river
    return float(interp(t,[0,T_AIR*.75,T_AIR+.05,T_AIR+.16,T_HIT-.22,T_HIT-.04,T_HIT+.03,T_HIT+.10,T_HIT+.25,T_HIT+.60,T_HIT+1.0],[.40,.36,.26,.185,.185,.24,.24,.36,.80,1.02,1.06])) if x<LIP-1 else float(interp(x,[LIP-1,LIP+1.2,LIP+5],[1.06,.80,.86]))
_sx=np.arange(0,70,.1); _sy=_smooth(interp(_sx,[1,3,6,9.5,13,16,19,23,28,33,37,LIP,LIP+9],[.62,.45,-.15,-.75,.25,.55,.05,-.75,-.55,.85,.65,.25,0]),14)
def steer(x): return interp(x,_sx,_sy)                                  # the thread of the current winds between the walls and the piers
# ------------------------------------------------------------------ waves: spectral tiles with true dispersion, plus what the piers do to the stream
def ss(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
class Tile:
    """Random sea on a periodic square: amplitude spectrum a(k), dispersion w2=gk+sk3; choppy; cutoffs give band-limited copies for far water"""
    def __init__(s,L,n,lo,hi,slope,seed,cuts=(0,),spread=0.,p=0.):
        s.L=L; s.n=n; g=np.random.default_rng(seed); k1=2*np.pi*np.fft.fftfreq(n,L/n); s.kx,s.ky=np.meshgrid(k1,k1,indexing='ij'); k=np.hypot(s.kx,s.ky); s.k=np.maximum(k,1e-6); lam=2*np.pi/s.k; w=ss(math.log(lo),math.log(lo*1.6),np.log(lam))*(1-ss(math.log(hi*.7),math.log(hi),np.log(lam)))*(k>0)
        amp=w*s.k**(-2.+p)*(1+spread*(s.kx/s.k)**2); z=(g.normal(size=k.shape)+1j*g.normal(size=k.shape))*amp; s.z=z*slope/math.sqrt((np.abs(z)**2*s.k**2).sum())/1.; s.om=np.sqrt(G*s.k+7.28e-5*s.k**3); s.cut=[np.exp(-(s.k*c/2.2)**2) if c else 1. for c in cuts]; e=np.abs(s.z)**2*s.k**2; s.lost=[float((e*(1-np.square(c))).sum()) for c in s.cut]
    def at(s,t,only=None): # heights, sideways displacement and crest sharpness for every cutoff
        z=s.z*np.exp(-1j*s.om*t); s.f=[None]*len(s.cut)
        for j,c in enumerate(s.cut):
            if only is not None and j!=only: continue
            q=np.fft.ifft2(np.stack([z*c,-1j*s.kx/s.k*z*c,-1j*s.ky/s.k*z*c]),axes=(1,2)).real*s.n**2; s.f[j]=np.moveaxis(q,0,-1).astype(np.float32)
        return s
    def jac(s,lam): # Jacobian of the choppy displacement: below ~.4 the crest folds and breaks
        f=s.f[0]; d=s.L/s.n; dx=lambda a,ax:(np.roll(a,-1,ax)-np.roll(a,1,ax))/(2*d); a=1+lam*dx(f[...,1],0); b=1+lam*dx(f[...,2],1); c=lam*dx(f[...,1],1); return a*b-c*c
    def get(s,x,y,i=0): return bil(s.f[i],x/s.L*s.n,y/s.L*s.n,True)
def bil(F,u,v,wrap=False): # bilinear lookup in index coordinates
    n,m=F.shape[:2]
    if not wrap: u=np.clip(u,0,n-1.001); v=np.clip(v,0,m-1.001)
    i=np.floor(u).astype(int); j=np.floor(v).astype(int); a=(u-i).astype(np.float32); b=(v-j).astype(np.float32); i1=i+1; j1=j+1
    if wrap: i%=n; i1%=n; j%=m; j1%=m
    if F.ndim>2: a=a[...,None]; b=b[...,None]
    return (F[i,j]*(1-a)+F[i1,j]*a)*(1-b)+(F[i,j1]*(1-a)+F[i1,j1]*a)*b
HUMPS=[(5.4,.045),(10.2,.055),(16.0,.03),(28.0,.07),(35.5,.09)]         # drowned steps across the bed: each throws a standing wave
OBST=[(px,py,.70) for px in PX if px<LIP for py in PY if abs(py)<14]
SX0,SDX=-2.,.08; SNX,SNY=int(48/SDX),int(48/SDX)
def standing(): # steady waves behind piers and drowned steps: linear theory of a stream past a pressure point, solved in wave-number space at the local speed
    H=np.zeros((SNX,SNY),np.float32); x=SX0+np.arange(SNX)*SDX; y=-24+np.arange(SNY)*SDX; X,Y=np.meshgrid(x,y,indexing='ij'); n=1024; d=SDX; k1=2*np.pi*np.fft.fftfreq(n,d); kx,ky=np.meshgrid(k1,k1,indexing='ij'); k=np.hypot(kx,ky); r=(np.arange(n)-n//2)*d; RX,RY=np.meshgrid(r,r,indexing='ij')
    def wake(u,p): ph=np.fft.fft2(np.fft.ifftshift(p)); mu=.10*u; e=-(ph*k)/(G*k-(u*kx)**2+2j*mu*u*kx*np.sign(1)+1e-3); e[0,0]=0; e*=np.exp(-(k*.10)**2); return np.fft.fftshift(np.fft.ifft2(e).real)
    def put(w,px,py): i=int(round((px-SX0)/SDX))-n//2; j=int(round((py+24)/SDX))-n//2; a0,a1=max(i,0),min(i+n,SNX); b0,b1=max(j,0),min(j+n,SNY); H[a0:a1,b0:b1]+=w[a0-i:a1-i,b0-j:b1-j]
    for px in PX:
        if px>LIP: continue
        u=float(U(px)); q=wake(u,np.exp(-((RX+.35)**2+RY**2)/(2*.30**2))-.55*np.exp(-(RX**2+RY**2)/(2*.6**2))); q*=(.05+.016*u)/max(np.abs(q[n//2+22:,:]).max(),1e-6)*ss(-.9,.2,RX); [put(q,px,py) for py in PY if abs(py)<14]
    hall=ss(TX-.3,TX+.6,X); H*=hall                                                                       # nothing of the hall's waves runs up the sewer
    for hx,hh in HUMPS: u=float(U(hx)); w_=2.6 if hx<TX else 9.; h0=H.copy(); q=wake(u,np.exp(-RX**2/(2*.30**2))*np.exp(-(RY/w_)**8)*(1+.25*np.sin(RY*1.7+hx))); q*=hh/np.abs(q).max(); put(q,hx,0.)
    for ix,sg,r0,z0 in INLETS: u=float(U(ix)); q=wake(u,np.exp(-(RX**2+RY**2)/(2*.28**2))); q*=.06/np.abs(q).max()*ss(-.5,.2,RX); put(q,ix+.2,sg*(RT-.75))
    for px,py,R0 in OBST:
        dx,dy=X-px,Y-py; rr=np.maximum(np.hypot(dx,dy),.2); u=float(U(px)); c=-dx/rr; H+=(.13*math.tanh(u*u/2/G/.5)*np.exp(-np.maximum(rr-R0*.96,0)/(.35*R0))*(np.maximum(c,0)**1.5*1.3-.45*(1-c*c))).astype(np.float32)
    return np.where((X<LIP),H,H*np.exp(-np.maximum(X-LIP,0)/2)).astype(np.float32)
AMPV=[.26,.42,.58,.66,.50,.62,.75,1.6,2.0,.6]                           # calmer at the head and in the hall, so that both carry reflections
class Sea: # everything the surface does away from the splash
    def __init__(s): s.A=Tile(11.3,512,.16,5.0,.145,3,(0,.35,1.3,3.4),.5); s.B=Tile(1.7,512,.018,.34,.105,5,(0,.05,.20),.0,.35); f=C+'/standing.npy'; s.H=np.load(f) if os.path.exists(f) else np.zeros((SNX,SNY),np.float32); s.r=np.random.default_rng(2).random((64,64)).astype(np.float32)
    def at(s,t,D,fine=True): s.t=t; s.D=D; s.A.at(t,None if fine else 1); (s.B.at(t) if fine else None); return s
    def still(s,x,y): return bil(s.H,(x-SX0)/SDX,(y+24)/SDX)
    def patch(s,x,y,l): q=bil(s.r,x/l,y/l,True); return q
    def swell(s,x,y,i=0): # metres: up, sideways x, sideways y; calm at the head of the nave, choppier as the stream quickens
        amp=interp(x,[0,3,9,TX,TX+4,34,LIP,XPOOL,XPOOL+4,XPOOL+25],AMPV); q=s.A.get(x-s.D,y,i); return q*(amp*(.45+1.1*s.patch(x-s.D,y,5.7)))[...,None]*np.array([1,.9,.9],np.float32)
    def ripple(s,x,y,i=0): X=x-s.D; w=ss(.30,.72,s.patch(X+3.1,y,1.9)*.55+s.patch(X,y+7.7,.73)*.45)*1.25+.06; w=w*interp(x,[0,8,24],[.70,.95,.90]).astype(np.float32); c,n=.8,.6; q=s.B.get(X*c+y*n,y*c-X*n,i); return np.stack([q[...,0],(q[...,1]*c-q[...,2]*n)*.7,(q[...,1]*n+q[...,2]*c)*.7],-1)*w[...,None]
    def z(s,x,y): return level(x)+s.still(x,y)+s.swell(x,y,1)[...,0]
def gsm(a,sig):
    from scipy.ndimage import gaussian_filter1d; return gaussian_filter1d(np.asarray(a,float),sig,axis=0,mode='nearest')
# ------------------------------------------------------------------ the ride: body and lens on a fine clock, then read at the film frames
def journey(sea=None):
    """dict t,b(body),D(travel of the water around us), T,RT (film clock), marks as frame numbers"""
    dt=.002; t=0.; q=HIT.copy(); D=0.; L=[]; v=PT[0]*V0; T_=[0.]; R_=[]; fr=0.; up=None; x=XB[0]; tl=tp=None
    while len(R_)<NF+30:
        if t<T_HIT: q=ballistic(t)[0]; D+=1.6*dt
        else:
            a=t-T_HIT; v+=(float(U(q[0]))-v)*dt*(4 if a<.6 else 9); q[0]+=v*dt; D+=v*dt; ty=float(steer(q[0])); q[1]+=(ty-q[1])*min(1,dt*6)
            if q[0]<LIP: z=-.62*(1-math.exp(-9.5*a))+1.05*max(a-.10,0)**1.15; q[2]=min(z,0)+float(level(q[0])); up=t if up is None and z>=0 else up; q[2]=q[2] if up is None else float(level(q[0]))
            else:
                tl=t if tl is None else tl
                if q[2]>POOL-.02 and tp is None: q[2]=float(level(q[0]))
                if q[2]<=POOL+.06 or tp is not None: tp=t if tp is None else tp; q[2]=max(q[2]-9.*math.exp(-(t-tp)*5)*dt,POOL-2.)
        L.append([t,*q,D]); r=rate(t,q[0]); fr+=24*dt/r if False else 0; t+=dt
        while t-T_[-1]>=rate(T_[-1],q[0])/24 and len(R_)<NF+30: R_.append(rate(T_[-1],q[0])); T_.append(T_[-1]+R_[-1]/24)
    L=np.array(L); T_=np.array(T_[:-1]); F=lambda t:float(interp(t,T_,np.arange(len(T_)))); return dict(t=L[:,0],b=L[:,1:4],D=L[:,4],T=T_,RT=np.array(R_),air=F(T_AIR),hit=F(T_HIT),up=F(up),lip=F(tl),plunge=F(tp),gate=float(np.interp(TX+.3,L[L[:,0]>T_HIT][:,1],[F(q) for q in L[L[:,0]>T_HIT][:,0]])),tup=up,tlip=tl,tpl=tp)
def lens(J,sea): # where the eye is and where it looks
    t,b=J['t'],J['b']; s=500.; fr=interp(t,J['T'],np.arange(len(J['T']))); up,hit,lip,pl=J['up'],J['hit'],J['lip'],J['plunge']; ride=(t>J['tup'])&(t<J['tlip']+.05); H=np.zeros((len(t),5)); I=np.nonzero(t>J['tup']-.3)[0][::10]
    for i in I: sea.at(t[i],J['D'][i],False); H[i]=sea.z(b[i,0]+np.array([0,.30,-.22,0,0]),b[i,1]+np.array([0,0,0,.25,-.25]))
    for k in range(5): H[:,k]=interp(np.arange(len(t)),I,H[I,k])
    surf=H.max(1); base=np.where(b[:,0]>LIP,level(b[:,0]),surf); eye=interp(fr,[0,J['air'],J['air']+14,hit-10,hit,up-2,up+8,up+40,lip-30,lip,pl-4,pl],[.036,.036,.13,.13,.03,.02,.22,.34,.42,.46,.55,.10]); z=np.where((t>J['tup']-.02)&(b[:,0]<LIP+99)&(t<J['tpl']),base,b[:,2]); w=ss(J['tup']-.12,J['tup']+.10,t); z=b[:,2]*(1-w)+np.where(t<J['tpl'],base,b[:,2])*w; zz=gsm(z,.06*s); k=ss(J['tup']-.1,J['tup']+.15,t)*(1-ss(J['tpl']-.25,J['tpl']-.1,t)); z=z*(1-k)+np.maximum(zz,surf*(b[:,0]<LIP)-9*(b[:,0]>=LIP)+.0)*k+eye; xy=np.stack([gsm(b[:,0],.02*s),gsm(b[:,1],.05*s)],1); xy[t<T_HIT-.06]=b[t<T_HIT-.06,:2]; e=np.concatenate([xy,z[:,None]],1)
    g=J['gate']; K=np.array([[0,-14,-2.5],[J['air']-6,-14,-2.5],[J['air']+8,-9,2.],[J['air']+26,-4,5],[hit-26,-2,-3],[hit-9,-3,-26],[hit,-4,-31],[hit+7,-4,-10],[up-6,-4,16],[up+4,-3,13],[up+20,-3,3],[up+40,2,4],[g-34,-2,5],[g-12,0,4],[g+4,1,7],[g+18,7,22],[g+34,15,30],[g+50,11,18],[g+66,2,3],[lip-14,0,-1],[lip-4,0,-7],[lip+5,0,-26],[lip+14,0,-44],[pl,0,-50],[pl+30,0,-40]]); from scipy.interpolate import PchipInterpolator as PI
    yaw=gsm(PI(K[:,0],K[:,1])(np.clip(fr,0,K[-1,0])),.05*s); pit=gsm(PI(K[:,0],K[:,2])(np.clip(fr,0,K[-1,0])),.05*s); f_=ss(up,up+12,fr)*(1-ss(lip-6,lip+4,fr)); sl=gsm(np.arctan2(H[:,1]-H[:,2],.52),.05*s); rl=gsm(np.arctan2(H[:,3]-H[:,4],.50),.05*s); vy=gsm(np.gradient(xy[:,1],.002),.2*s); pit=pit+np.degrees(sl)*.45*f_; rol=-np.degrees(rl)*.45*f_+np.clip(-vy*5,-6,6)*f_+1.2*np.sin(t*1.9)*f_; yaw=yaw+np.clip(np.degrees(np.arctan2(vy,4))*.6,-7,7)*f_
    fov=interp(fr,[0,J['air'],J['air']+20,hit,up,lip-20,lip+10],[98,98,102,102,98,99,105]); return dict(e=e,yaw=yaw,pit=pit,rol=rol,fov=fov,surf=surf)
# ------------------------------------------------------------------ foam: born where water breaks, carried by the current, dying slowly
GX0,GDX=-1.,.05; GNX,GNY=int(50/GDX),int(26/GDX)                         # grid fixed in the building, y from -13
def fbm(rng,shape,l,o=3): # smooth periodic noise fields, unit variance, correlation length l cells
    from scipy.ndimage import gaussian_filter; a=0
    for i in range(o): s=max(l/2**i,1.2); a=a+gaussian_filter(rng.normal(size=shape),s,mode='wrap')*s*.6**i
    return ((a-a.mean())/a.std()).astype(np.float32)
def pulses(J,Q,t): # each time we bob, a ring of ripples runs out from us: (birth, centre in water coordinates)
    o=[]; k=math.floor((t-J['tup'])/.80)
    for i in range(max(0,k-3),k+2):
        tk=J['tup']+.80*i+.09*math.sin(i*2.4)
        if tk<=t<J['tlip']: j=int(np.searchsorted(J['t'],tk)); o.append((tk,float(J['b'][j,0]-J['D'][j]),float(J['b'][j,1])))
    return o
def adv(F,ux,uy,dt,d,I,Jj): from scipy.ndimage import map_coordinates; return map_coordinates(F,[I-ux*dt/d,Jj-uy*dt/d],order=1,mode='constant').astype(np.float32)
def bake(out='bake',step=1):
    out=C+'/'+out; os.makedirs(out,exist_ok=True); np.save(C+'/standing.npy',standing()); sea=Sea(); J=journey(); Q=lens(J,sea); np.savez(out+'/cam.npz',**J,**Q); print({k:round(J[k],1) for k in ('air','hit','up','gate','lip','plunge')},flush=True)
    step=int(step)
    if step==0: return
    x=GX0+np.arange(GNX)*GDX; y=-13+np.arange(GNY)*GDX; X,Y=np.meshgrid(x,y,indexing='ij'); Us=U(X).astype(np.float32); u=np.ones_like(X); v=np.zeros_like(X); src0=np.zeros_like(X); ins=np.zeros_like(X,bool); I,Jj=np.meshgrid(np.arange(GNX),np.arange(GNY),indexing='ij'); hall=X>TX
    for px,py,R0 in OBST:
        dx,dy=X-px,Y-py; r2=np.maximum(dx*dx+dy*dy,(.92*R0)**2); r=np.sqrt(r2); c=dx/r; q=R0**2/r2*np.exp(-np.maximum(r-R0,0)/2.5)*hall; u-=q*(2*c*c-1); v-=q*2*c*dy/r; src0+=1.3*np.exp(-((r-1.03*R0)/.10)**2)*(.15+np.maximum(-c,0)**2+.8*(1-c*c)**2)+.35*ss(.2,.8,dx)*np.exp(-np.maximum(dx,0)/1.6)*np.exp(-(dy/.45)**2); ins|=r2<=(.93*R0)**2
    wallt=np.where(Y>0,LEDGE['y'],RT); src0+=.55*np.exp(-((np.abs(Y)-wallt+.04)/.07)**2)*(X<TX); ins|=(~hall)&(np.abs(Y)>wallt+.02)
    for ix,sg,r0,z0 in INLETS: rr=np.hypot(X-ix-.22,Y-sg*(RT-.80)); src0+=9.*np.exp(-(rr/.34)**2)+2.5*np.exp(-((rr-.50)/.14)**2)
    src0+=5.*np.exp(-((X-VEIL['x']-.10)/.16)**2)*(np.abs(Y)<2.8)
    for fx,fy,wx,wy in FALLS: src0+=5.*np.exp(-(np.maximum(np.abs(X-fx)-wx,0)/.18)**2-(np.maximum(np.abs(Y-fy)-wy,0)/.18)**2)
    for hx,hh in HUMPS: src0+=.45*(hh/.06)*np.exp(-((X-hx-.8-.16*U(hx))/.13)**2)*(np.abs(Y)<(2.7 if hx<TX else 11))
    rng=np.random.default_rng(6); N1=fbm(rng,(GNX,GNY),9); N2=fbm(rng,(GNX,GNY),14); P1=fbm(rng,(GNX,GNY),16); P2=fbm(rng,(GNX,GNY),6); cu,cv=np.gradient(P1,GDX)[1],-np.gradient(P1,GDX)[0]; k=cu.std(); cu/=k; cv/=k; du,dv=np.gradient(P2,GDX)[1],-np.gradient(P2,GDX)[0]; k=du.std(); du/=k; dv/=k; roll=lambda A,a,b=0:np.roll(A,(int(a),int(b)),(0,1)); g=np.zeros((GNX,GNY),np.float32)
    T_all=np.r_[np.arange(-3.,0,1/12),J['T'][:NF]]; t0=T_all[0]
    for n,t in enumerate(T_all):
        f=n-(len(T_all)-NF); dt=float(t-t0); t0=t; sub=max(1,int(math.ceil(dt/.045)))
        for _ in range(sub):
            h=dt/sub; D=2.8*t; a=.13; uu=Us*(u+a*(roll(cu,D/GDX)*.7+roll(du,D/GDX)*.5)); vv=Us*(v+a*(roll(cv,D/GDX)*.7+roll(dv,D/GDX)*.5)); uu[ins]=0; vv[ins]=0; g=adv(g,uu,vv,h,GDX,I,Jj) if h>0 else g
            src=src0*np.clip(.35+.9*roll(N1,t*16,t*9),0,2.4); rs=np.hypot(X-HIT[0],Y-HIT[1]); src=src+(4.*np.exp(-(rs/.22)**2)+(9.*math.exp(-(t-T_HIT)/.35)*np.exp(-(rs/.65)**2) if t>T_HIT else 0)); src=src+np.where(X>LIP+.6,4.*np.clip(.4+.9*roll(N1,D/GDX*2),0,2.5)*ss(LIP+.6,LIP+4,X),0)+np.where(X>XPOOL-.5,12*np.exp(-((X-XPOOL-.6)/1.3)**2),0); g=g+src*h; g=g/(1+g*h*.5)*math.exp(-h/1.5); g[ins]=0
        if f>=0 and f%step==0: np.savez(f'{out}/f{f:05d}.npz',g=g.astype(np.float16),D=float(interp(t,J['t'],J['D'])),t=t)
        if n%48==0: print('bake',f,f't={t:.2f} g={np.percentile(g,99):.2f}/{g.max():.2f}',flush=True)
# ------------------------------------------------------------------ simulations
def lib(): # the crew's solver with real river ends: velocity-driven inflow and hydrostatic outflow instead of two dam breaks
    import ctypes as c, subprocess; sys.path.insert(0,ROOT+'/sim'); import flow; s=open(ROOT+'/sim/flow.cpp').read(); out=C+f'/libtrunk{os.getpid()}.dylib'
    def rep(a,b,n=1): nonlocal s; assert s.count(a)>=1,a; s=s.replace(a,b,n)
    rep('static double solve(F dt){ size_t A=(size_t)NY*NZ;','''static F UT=0,UB=0,UL=-1; static bool RIV=false; static std::vector<F> HB; extern "C" void river(F a,F b,F l){ RIV=true; UT=a; UB=b; UL=l; }
static double solve(F dt){ size_t A=(size_t)NY*NZ; if(RIV){ HB.assign(A,0.f); for(int j=0;j<ny;j++){ for(int k=0;k<nz;k++){ phi[I(0,j,k)]=phi[I(1,j,k)]=phi[I(2,j,k)]; phi[I(nx-1,j,k)]=phi[I(nx-2,j,k)]; } F top=-1; for(int k=nz-1;k>=0;k--){ F f=phi[I(nx-2,j,k)]; if(f<0&&top<0){ top=k+.5f-f; if(UL>0) top=.4f*top+.6f*std::min(top,UL); } HB[j*NZ+k]=top<0?0:std::max(0.f,(top-k-.5f)*9.81f*dt); }
    for(int k=0;k<nz;k++){ U[I(nx,j,k)]=U[I(nx-1,j,k)]; for(int i=0;i<2;i++) if(wx[I(i,j,k)]>0){ F u=U[I(2,j,k)]; U[I(i,j,k)]=mu[I(2,j,k)]?u*(1-UB)+UT*UB:UT; } } } }''')
    rep('if(q<2){ d+=w[q]; } continue; }','if(q==1||(q==0&&!RIV)){ d+=w[q]; if(RIV) r+=w[q]*HB[j*NZ+k]; } continue; }')
    rep('if(j<ny&&k<nz) upd(U[c]','if(RIV&&i==0){ mu[c]=(j<ny&&k<nz&&wx[c]>0); } else if(RIV&&i==nx){ bool o=j<ny&&k<nz&&wx[c]>0&&phi[c-A]<0; mu[c]=o; if(o) U[c]-=HB[j*NZ+k]-pr[c-A]; } else if(j<ny&&k<nz) upd(U[c]')
    open(C+'/flow_trunk.cpp','w').write(s); subprocess.check_call(['clang++','-O3','-ffast-math','-mcpu=native','-std=c++17','-shared','-o',out,C+'/flow_trunk.cpp'])
    M=c.CDLL(out); os.remove(out); f=c.c_float; M.solid.restype=flow.fp; M.arr.restype=flow.fp; M.count.restype=c.c_size_t; M.step.restype=c.c_double; M.vmax.restype=f; M.bubn.restype=c.c_size_t; flow.L=M; return flow,M,f
class Box: # one simulation window in local coordinates, lower corner o
    def __init__(b,o,size,dx,sdf,solver,bub=None):
        b.fl,b.M,b.f=lib() if not hasattr(Box,'fl_') else Box.fl_; Box.fl_=(b.fl,b.M,b.f); b.dx=dx; b.o=np.round(np.array(o,float)/dx)*dx; b.n=np.ceil(np.array(size)/dx).astype(int); b.F=b.fl.Flow(*[int(i) for i in b.n],dx,0,0); b.F.params(**solver); b.F.bub(**(bub or dict(k=0))); b.sdf=sdf; b.rng=np.random.default_rng(1)
        b.F.a[2][:]=-G; b.Y,b.Z=np.meshgrid(b.o[1]+np.arange(b.n[1]+1)*dx,b.o[2]+np.arange(b.n[2]+1)*dx,indexing='ij'); b.slices(0,b.n[0]+1)
    def slices(b,i0,i1):
        for i in range(i0,i1): b.F.sol[i]=b.sdf(b.o[0]+i*b.dx,b.Y,b.Z)/b.dx
        b.F.weights()
    def cell(b,p): return (np.asarray(p)-b.o)/b.dx
    def loc(b,c): return b.o+np.asarray(c)*b.dx
    def emit(b,p,v): # local metres, m/s
        c=b.cell(p); ok=((c>1.02)&(c<b.n-1.02)).all(1); b.F.emit(np.concatenate([c,np.broadcast_to(v,c.shape)],1)[ok]) if ok.any() else None
    def fill(b,i0,i1,wet,vel,per=8,limit=None):
        ny,nz=int(b.n[1]),int(b.n[2]); c=np.stack(np.meshgrid(np.arange(i0,i1),np.arange(ny),np.arange(nz),indexing='ij'),-1).reshape(-1,3)
        if limit is not None: c=np.repeat(c,limit.reshape(-1),0)
        else: c=np.repeat(c,per,0)
        c=c+b.rng.random(c.shape); p=b.loc(c); ok=wet(p); ok[ok]&=b.F.probe(c[ok])[:,0]>.1; b.emit(p[ok],vel(p[ok])) if ok.any() else None
    def refill(b,wet,vel,i0=1,m=4): # keep the first slices topped up to the nominal level
        p=b.F.parts(); p=p[p[:,0]<i0+m]; c=p[:,:3].astype(int); cnt=np.zeros((i0+m,b.n[1],b.n[2]),int); np.add.at(cnt,tuple(c.T),1); u=float(p[:,3].mean()) if len(p)>200 else None; b.fill(i0,i0+m,wet,vel if u is None else (lambda q:vel(q)*np.array([u/max(vel(q)[:,0].mean(),.1),0,0]) if len(q) else vel(q)),limit=np.where(cnt[i0:]<6,8-cnt[i0:],0))
    def save(b,path,mesh,**kw):
        bb=b.F.bubbles(); v,vv,q,d=b.F.mesh(**mesh); np.savez(path,v=b.loc(v).astype(np.float32),vel=vv.astype(np.float16),q=q,d=b.loc(d[:,:3]).astype(np.float32),dv=d[:,3:6].astype(np.float16),dn=d[:,6].astype(np.uint8),b=np.concatenate([b.loc(bb[:,:3]),bb[:,6:7],bb[:,9:10]],1).astype(np.float32),bv=bb[:,3:6].astype(np.float16),o=b.o,n=b.n,dx=b.dx,**kw); return len(q),len(d),len(bb)
def pipe_section(rng,m,depth=.056,r=.076): # random points across the clay pipe's running water: offsets along (side, up)
    a=rng.uniform(-r,r,(m*6,2)); a=a[(np.hypot(a[:,0],a[:,1])<r-.002)&(a[:,1]<-r+depth)]; return a[rng.permutation(len(a))[:m]]
AREA=.076**2*np.arccos(1-.056/.076)-(.076-.056)*np.sqrt(2*.076*.056-.056**2); QJ=AREA*V0
_h=np.cross([0,0,1.],PT); SIDE=_h/np.linalg.norm(_h); UPP=np.cross(PT,SIDE)
def jet(out,nf=96,dx=.0042,pre=.80): # the lateral's own stream, fine enough to sit three centimetres from the lens
    os.makedirs(out,exist_ok=True); import time; h=np.array([PT[0],PT[1],0]); h/=np.linalg.norm(h); lf=np.array([-h[1],h[0],0]); B=np.stack([h,lf,[0,0,1]]); sl=PT[2]/np.hypot(PT[0],PT[1]); to=lambda q:MOUTH+np.asarray(q)@B; zb=-MOUTH[2]-.06
    def sd(X,Y,Z):
        r=np.hypot(Y,Z-X*sl); return .076-r if X<-.0005 else np.full_like(Y,min(9*dx,1.))
    S=dict(sigma=.072,fric=.002,dens=.15,iters=50); b=Box((-.47,-.19,zb),(1.42,.38,.13-zb),dx,sd,S,dict(k=1.5,shear=170,m=20000)); wet=lambda p:(np.hypot(p[:,1],p[:,2]-p[:,0]*sl)<.0745)&(p[:,2]-p[:,0]*sl<-.076+.056+.004*np.sin(p[:,0]*40+p[:,1]*30))&(p[:,0]<0); vel=lambda p:np.tile([V0,0,V0*sl],(len(p),1)); b.fill(1,int(.46/dx),wet,vel); b.M.river(b.f(V0),b.f(.4),b.f(-1.)); print(b.n,b.F.count,flush=True); t=-pre; fr=0
    while fr<nf:
        left=.01 if t<0 else rate(t,XB[0])/24
        if t>=0:
            bb=b.F.bubbles(); v,vv,q,d=b.F.mesh(up=1,rad=2.,rr=.8,smooth=2,relax=4,into=1.2,minn=5); np.savez(f'{out}/f{fr:05d}.npz',v=to(b.loc(v)).astype(np.float32),vel=(vv@B).astype(np.float16),q=q,d=to(b.loc(d[:,:3])).astype(np.float32),dv=(d[:,3:6]@B).astype(np.float16),dn=d[:,6].astype(np.uint8),b=np.concatenate([to(b.loc(bb[:,:3])),bb[:,6:7],bb[:,9:10]],1).astype(np.float32),bv=(bb[:,3:6]@B).astype(np.float16),t=t); fr+=1
            if fr%6==1: print(fr-1,f't={t:.3f} np={b.F.count/1e6:.2f}M quads={len(q)//1000}k drops={len(d)}',flush=True)
        while left>1e-7:
            dt=min(left,2.4*dx/max(b.F.vmax(),1.),.004); dt=left if left-dt<dt*.3 else dt; b.refill(wet,vel); bod=[]
            if 0<=t<T_HIT: p,v=ballistic(t); c=b.cell((p-MOUTH)@B.T); bod=[[*c,1,0,0,.0125,.010,*(v@B.T),0,0,0,.6]]
            b.F.bodies(bod); b.F.step(dt); b.F.sink([-1,9999,-1,9999,-1,5]); t+=dt; left-=dt
SW=dict(o=(-.10,-.45,-.80),s=(2.5,2.4,1.55))                             # splash window
def splash(out,dx=.0165,pre=.55,f0=None,f1=None): # the stream and then we ourselves strike the pool. Frames are film frames
    os.makedirs(out,exist_ok=True); import time; J=journey(); f0=int(J['hit'])-52 if f0 is None else f0; f1=int(J['hit'])+6 if f1 is None else f1; FT=J['T']; o,s=SW['o'],SW['s']
    def sd(X,Y,Z): return np.minimum(np.minimum(np.minimum(Y-o[1],o[1]+s[1]-Y),Z-o[2])-2.5*dx,min(9*dx,X-o[0]-2.5*dx,o[0]+s[0]-2.5*dx-X))      # a tank: solid on every side but the top
    b=Box(o,s,dx,sd,dict(sigma=.072,fric=0.,dens=.15,iters=60),dict(k=1.4,shear=30,m=60000)); wet=lambda p:p[:,2]<0; b.fill(3,int(b.n[0])-3,wet,lambda p:np.zeros((len(p),3))); print(b.n,b.F.count/1e6,'M',flush=True); t=float(FT[f0])-pre; ts=T_HIT-.125; r=.05; rng=b.rng; hitv=ballistic(T_HIT)[1]
    def step(dt):
        p,v=ballistic(ts); m=rng.poisson(QJ*dt/(dx**3/8)); a=pipe_section(rng,m); m=len(a); k=1/(np.linalg.norm(v)/V0)**.5; b.emit(p+(a[:,:1]*SIDE*k+(a[:,1:]+.045)*UPP*k)*1.1+v*dt*rng.random((m,1))+rng.normal(0,.004,(m,3)),v) if m else None
        bod=[]
        if T_HIT-.16<t<T_HIT+.14: a=max(0,t-T_HIT); q=ballistic(t)[0] if t<T_HIT else HIT+hitv*np.array([.03,.03,0])+[0,0,-.62*(1-math.exp(-9.5*a))]; w=ballistic(t)[1] if t<T_HIT else np.array([hitv[0]*.5,0,-.62*9.5*math.exp(-9.5*a)]); c=b.cell(q); bod=[[*c,0,0,-1.,.065/dx*dx,.05,*w,0,0,0,.9]]        # we are the size of a fist here: enough to raise a crown
        b.F.bodies(bod); b.F.step(dt)
    n0=b.F.count; f=f0; tw=time.time()
    while f<=f1:
        while t<FT[f]-1e-7: dt=min(FT[f]-t,2.6*dx/max(b.F.vmax(),1.),.012); dt=FT[f]-t if FT[f]-t-dt<dt*.3 else dt; step(dt); t+=dt
        nq,nd,nb=b.save(f'{out}/f{f:05d}.npz',dict(up=1,rad=2.,rr=.8,smooth=2,relax=3,into=1.2,minn=5),t=t)
        if f%4==0: print(f,f't={t:.3f} np={b.F.count/1e6:.2f}M quads={nq//1000}k drops={nd} bub={nb} vmax={b.F.vmax():.1f} {time.time()-tw:.0f}s',flush=True)
        f+=1
if __name__=='__main__':
    k=sys.argv[1]; a=sys.argv[2:]; bake(*a) if k=="bake" else splash(C+"/splash",*map(float,a)) if k=="splash" else globals()[k](C+"/"+(a[0] if a else k))
