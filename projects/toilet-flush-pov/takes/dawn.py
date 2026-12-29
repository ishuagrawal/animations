"""Take "dawn": outfall pipe -> the iron flap dips and the day goes out -> it is thrown open -> the fall -> a second under water -> drifting stillness at sunrise -> one drop. 336 frames at 24 fps.
Moments (frames): flap shuts 36-44, bursts open 57-67, mouth FM, plunge FP, eye back above water FS, last drop lands FD."""
import numpy as np, math, os
import layouts.dawn as L, sets.dawn as D
from layouts.dawn import R,INV,ZC,ZW,U,SUN,SUN_AZ,C
from sets.dawn import ss
NF=336; FPS=24.
# ------------------------------------------------------------------ clocks
_F=np.arange(-12,NF+40)
FM=68.; SLOW=.29
def _rate(f): return 1-.52*ss(284,298,f)-(1-SLOW)*ss(FM-3,FM+7,f)*(1-ss(FM+32,FM+46,f))          # the fall is drawn out: a moment to see where we are
_fine=np.arange(-40,NF+40,.02); _TAU=np.concatenate([[0],np.cumsum(_rate(_fine[:-1]+.01)*.02/FPS)]); _TAU-=np.interp(0,_fine,_TAU)
def tau(f): return np.interp(f,_fine,_TAU)                         # real seconds
TM=float(tau(FM)); XS=lambda t:U*(t-TM)                            # the eye passes the mouth at frame FM
TF=.405; TP=TM+TF; XP=U*TF                                         # plunge: 0.4 s and 1.6 m later
FP=float(np.interp(TP,_TAU,_fine)); SH=FP-92.; CUR=.13                         # current of the estuary, m/s
sea=D.sea_field(); duct=D.pipe_field()
FD=300; DROP=None                                                   # frame at which the falling drop lands
# ------------------------------------------------------------------ rider path (real time -> position without waves)
def base(t):
    t=np.asarray(t,float); x=np.where(t<TP,XS(t),0.); a=np.clip(t-TP,0,None); x=np.where(t<TP,x,XP+CUR*a+(U-CUR)*.50*(1-np.exp(-a/.50))); fall=np.clip(t-TM,0,None); z=np.where(t<TP,ZW+.082-.5*L.G*np.minimum(fall,TF)**2,0.); q=a/.30; z=np.where(t<TP,z,-.50*q*np.exp(1-q)+.036*ss(1.0,1.75,a)); y=.10*np.sin(t*1.3)*(1-ss(TM-.6,TM,t))+.42*ss(TP,TP+3.5,t); return np.stack([x,y,z],-1)
def bob(t): # soft landing on the surface: a decaying buoyant bob, then only the swell
    a=np.clip(np.asarray(t,float)-TP-2.15,0,None); return ss(0,.25,a)*.013*np.exp(-a/1.5)*np.sin(a*4.6)
_G=np.exp(-.5*(np.arange(-60,61)/24.)**2); _G/=_G.sum()
_tt=np.arange(-2.4,16,.01); _B=base(_tt); _B[:,2]+=bob(_tt); _pad=np.pad(_B,((60,60),(0,0)),'edge'); _g=np.exp(-.5*(np.arange(-60,61)/2.6)**2); _g/=_g.sum(); _S=np.stack([np.convolve(_pad[:,i],_g,'valid') for i in range(3)],1)   # 26 ms smoothing takes the corner off the splash
_wave={}
def wave(x,y,t,amp=None): # local water level under the eye, only what a floating crumb would follow
    k=round(float(t)*1e4)
    if k not in _wave: o=np.array([[0,0],[.05,0],[-.05,0],[0,.05],[0,-.05]]); f=sea.at(float(t)); _wave[k]=float(sum(f.tiles[i].sample(x+o[:,0]-CUR*t,y+o[:,1]).mean() for i in (1,2,3)))
    return _wave[k]
def CHOP(f): f=f-SH; return 1.9*(1-ss(128,175,f))                             # the outfall keeps the water above us broken
def amp(f): f=f-SH; return 1.55-.78*ss(130,175,f)-.60*ss(180,275,f)          # ripples die down as we leave the outfall
DUNK=((169,.0325,6.5),(211,.0215,8.))                                   # twice the water comes half over the lens: frame, metres, width in frames
def eye(f):
    t=float(tau(f)); p=np.array([np.interp(t,_tt,_S[:,i]) for i in range(3)]); w=ss(TP+1.4,TP+2.0,t)
    if w>0: p[2]+=w*(wave(p[0],p[1],t)*amp(f)*.9+float(packets(np.array([p[0]]),np.array([p[1]]),f)[0])*.45)+.007*ss(215,290,f)-sum(a*math.exp(-((f-f0)/w_)**2) for f0,a,w_ in DUNK)
    return p
# keyed look: frame, azimuth, pitch, roll, field of view
KEY=np.array([[0,0,-1.5,0,104],[28,1.5,-2,2.5,104],[54,-1,-2.5,-2,104],[68,1,-1,0,104],[78,5,2.0,1.5,104],[86,7,-3,2,103],[95,9,-27,3,102],[101,10,-8,5,101],[108,12,26,4,100],[121,14,43,-3,100],[133,14,37,-4,99],[143,12,12,2,98],[152,10,6,-1.5,97],[176,8,6.0,1.2,95],[220,7,6.0,-.8,92],[268,8,5.2,.6,90],[306,9,4.2,0,88],[336,9.5,4.0,0,87],[376,9.5,4.0,0,87]],float)
def _hermite(x,X,Y): # monotone-ish cubic through the keys
    h=np.diff(X); d=np.diff(Y)/h; m=np.r_[d[0],np.where(d[1:]*d[:-1]<=0,0,(h[:-1]+h[1:])*3/((2*h[1:]+h[:-1])/np.where(d[:-1]==0,1,d[:-1])+(h[1:]+2*h[:-1])/np.where(d[1:]==0,1,d[1:]))/1.),d[-1]]; m[1:-1]=np.where(d[1:]*d[:-1]<=0,0,m[1:-1]); i=int(np.clip(np.searchsorted(X,x)-1,0,len(X)-2)); s=(x-X[i])/h[i]; return (2*s**3-3*s*s+1)*Y[i]+(s**3-2*s*s+s)*h[i]*m[i]+(-2*s**3+3*s*s)*Y[i+1]+(s**3-s*s)*h[i]*m[i+1]
_K=np.array([[_hermite(f,KEY[:,0],KEY[:,i]) for i in range(1,5)] for f in np.arange(-6,NF+20,.25)]); _g2=np.exp(-.5*(np.arange(-40,41)/11.)**2); _g2/=_g2.sum(); _K=np.stack([np.convolve(np.pad(_K[:,i],40,'edge'),_g2,'valid') for i in range(4)],1)
SIDE=os.environ.get('SIDE','')                                        # above | below: keep the lens on that side of the surface, for the frames in which the water line crosses the window
def side(p,z,m=.035): # soft limit of the eye's height against a water level z
    return p if not SIDE else np.r_[p[:2],z+m+.012*np.logaddexp(0,(p[2]-z-m)/.012) if SIDE=='above' else z-m*2-.012*np.logaddexp(0,(z-m*2-p[2])/.012)]
XIN=-16.206                                                          # where the treatment works' last channel lets us into this pipe
def before(f): # the approach: the treatment works' own ride, seen in this pipe's coordinates
    import sets.plant as PL; p,d,u,fov,v=PL.cam((f+PL.NF-PL.OVER)/FPS); q=np.array([p[0]-PL.XM,p[1],p[2]+1.1+ZC]); q=side(q,float(duct_z(np.array([q[0]]),np.array([q[1]]),float(tau(f)))[0])); return dict(pos=q,dir=d,up=u,fov=float(fov),clip=.0006,far=2000,az=math.degrees(math.atan2(d[1],d[0])))
def camera(f):
    if f<0: return before(f)
    az,pi,ro,fov=[np.interp(f,np.arange(-6,NF+20,.25),_K[:,i]) for i in range(4)]; p=eye(f); p=np.array(p,float); p[2]+=.05*math.exp(-((f-171.5)/7.)**2); t=f/FPS;   # lifted over the one crest that used to swallow the lens
    calm=ss(140,200,f); k=1-.75*calm
    az+=k*(1.1*math.sin(t*2.1)+.5*math.sin(t*5.3+1)); pi+=k*(.7*math.sin(t*2.9+2)+.35*math.sin(t*6.1)); ro+=k*(1.6*math.sin(t*1.7+.5)+.6*math.sin(t*4.1))
    a,b,r=np.radians([az,pi,ro]); d=np.array([math.cos(b)*math.cos(a),math.cos(b)*math.sin(a),math.sin(b)]); s=np.cross(d,[0,0,1.]); s/=np.linalg.norm(s); u=np.cross(s,d); up=u*math.cos(r)+s*math.sin(r); q=dict(pos=p,dir=d,up=up,fov=float(fov),clip=.0006,far=2000,az=az)
    if f>FP+40: q['focus']=1.1; q['fstop']=18.
    if SIDE: q['pos']=side(p,float(level(np.array([p[0]]),np.array([p[1]]),f)[0]) if f>FP+20 else 0.,.05 if f<FP+20 else .016)
    return q
def shutter(f): return .30+.12*float(ss(FM-6,FM+8,f))-.17*float(ss(FP+2,FP+8,f)*(1-ss(FS+2,FS+14,f)))      # shorter under water: the eye is busy enough there
FLK=np.array([[-20,88],[26,87],[33,80],[41,34],[45,39],[50,35],[56,36],[59,52],[64,90],[70,99],[78,92],[90,94],[400,93]],float)   # frame, opening of the flap in degrees from hanging
_fl=np.interp(np.arange(-12,NF+20),FLK[:,0],FLK[:,1]); _fl=np.convolve(np.pad(_fl,3,'edge'),np.array([.05,.12,.2,.26,.2,.12,.05]),'valid')
def flap_deg(f): return float(np.interp(f,np.arange(-12,NF+20),_fl))
def exposure(f): return _expo(max(f,0.)) if f>=0 else float(_expo(0.)-.70*ss(-4,-26,f))
def _expo(f): # auto exposure: open for the pipe, about 2.8 stops too bright at the mouth; the planet comes out of the white as it closes, with a small overshoot
    a=(2.85+.60*ss(FM-22,FM+1,f))*(1-ss(FM+2,FM+27,f)**.8)-.38*ss(FM,FM+27,f)-.16*math.exp(-((f-FM-28)/8.)**2); return float(a+.75*ss(FP+3,FP+9,f)*(1-ss(FP+40,FP+52,f)))
# ------------------------------------------------------------------ extra waves
PK=[(163,.017,.30,-2.6,.35),(201,.013,.24,2.5,.30)]                  # frame at the lens, height, length, heading (radians), packet width
def packets(x,y,f):
    z=np.zeros(np.broadcast(x,y).shape); t=float(tau(f))
    for F0,a,l,h,w in PK:
        if abs(f-F0)>90: continue
        t0=float(tau(F0)); p=np.array([np.interp(t0,_tt,_S[:,i]) for i in (0,1)]); k=2*np.pi/l; om=math.sqrt(9.81*k+7.3e-5*k**3); cg=om/(2*k); cx,cy=math.cos(h),math.sin(h); s=(x-p[0]-CUR*(t-t0))*cx+(y-p[1])*cy; q=-(x-p[0])*cy+(y-p[1])*cx; s=s-.12*q*q; z=z+a*np.exp(-((s-cg*(t-t0))/w)**2)*np.exp(-(q/1.6)**2)*np.cos(k*s-om*(t-t0))
    return z
def droppos(): # the drop lands in the sun's reflection, a forearm ahead of the last view
    p=eye(FD); a=math.radians(SUN_AZ-1.6); return np.array([p[0]+.31*math.cos(a),p[1]+.31*math.sin(a)])
# ------------------------------------------------------------------ meshes
def polar(f,p,az):
    """Sheet centred under the eye: cell size grows with distance, so ripples of 2 mm near the lens and 30 cm far off cost the same."""
    full=FP+3<f<FP+56; r=np.r_[np.arange(.002,.09,.0012),np.geomspace(.0915,900,980 if not full else 640)]; n=1020 if not full else 1100; a=np.radians(az)+(np.linspace(-1.22,1.22,n) if not full else np.linspace(-np.pi,np.pi,n)); return r,a
def sea_mesh(K,f):
    q=camera(f); p=q['pos']; t=float(tau(f)); c0=np.array([max(p[0],.3 if f<FP+3 else -9),p[1]]); r,a=polar(f,p,q['az']); 
    if f<FP+3: r=np.geomspace(.05,1200,700 if f>FM-10 else 380); a=a if f>FM-10 else a[::2]
    Q,A=np.meshgrid(r,a,indexing='ij'); X=c0[0]+Q*np.cos(A); Y=c0[1]+Q*np.sin(A); cell=np.maximum(np.gradient(r)[:,None]*np.ones_like(A),Q*(a[1]-a[0])).astype(np.float32); z,lost=sea.at(t)(X-CUR*t,Y,cell); gust=.55+.9*D.n2((X-.5*t)*.13,Y*.13,61,3)+.35*(D.n2((X-.3*t)*.9,Y*.55,62,3)-.5); am=amp(f)*gust; g2=1+CHOP(f)*np.exp(-((X-2.9)**2+Y**2)/4.); z=z*am*g2; lost=lost*am**2
    if f<255: z=z+packets(X,Y,f)*np.exp(-Q/6)
    fo=f-SH
    if 96<fo<160: z=z+boil(X,Y,t)*(1-ss(138,160,fo))
    if f>=FD: d=droppos(); near=Q<1.6; rr=np.hypot(X-d[0]-CUR*(t-float(tau(FD))),Y-d[1]); z=z+np.where(near,rings(rr,t-float(tau(FD))),0)
    z=z-Q*Q/12.7e6; foam=np.zeros_like(z)
    if 96<fo<175: foam=foamfield(X,Y,t)*(1-ss(110,170,fo))*.8*ss(3.4,.4,np.hypot(X-3.2,Y*.8))
    return np.stack([X,Y,z],-1),np.sqrt(np.sqrt(lost*1.2)+1e-9)*.62*ss(.4,3.,Q),foam,len(r),len(a)
def rings(r,dt): # the drop, and .17 s later the bead its splash threw up
    z=(.60+.85*ss(.05,.20,dt))*D.ring(r,max(1e-3,dt)); return z+.75*D.ring(r,dt-.17,a=.0075) if dt>.171 else z
def boil(x,y,t): r=np.hypot(x-2.9,y*.8); return .030*np.exp(-(r/1.0)**2)*(D.n2(x*2.4-t*1.6,y*2.4+t*.5,63,4)-.45)*2.2
def foamfield(x,y,t): u=x-.45*t; w=D.n2(u*2.2,y*2.2+.1*t,64,3)-.5; return np.clip(D.n2(u*3.1+w*2.4,y*4.6-w*2.,65,5)*2.1-.72,0,1)
def duct_z(x,y,t): # surface of the fast flow in the pipe: ripples ride with it, wedge waves from the joints stand still
    z,_=duct.at(t)(x-U*t,y); z=z*1.15
    for q,s,a in ((-1.1,1,.012),(-2.93,-1,.010),(-4.76,1,.012),(-6.59,1,.008),(-8.42,-1,.011),(-10.25,1,.009)): d=(x-q)-(.82-s*y)*1.75; z=z+a*np.exp(-(d/.045)**2)*np.where(d>-.3,1,0)*np.clip(1-(.82-s*y)*.55,0,1)
    z=z+1.5*np.exp(-np.maximum(x-XIN,0)/.90)                                # drawn down from the full channel under the lamps
    xs=XS(t)+.95; k=float(ss(.9,1.6,t)); z=z+k*.055*np.exp(-((x-xs-.10*np.cos(y*2.))/np.where(x>xs,.16,.34))**2)*ss(-.55,-1.2,x)
    return z+ZW-.5*L.G*np.clip(x/U,0,None)**2
def ductfoam(V,t): u=V[...,0]-U*t; y=V[...,1]; return np.clip(D.n2(u*1.3+.4*np.sin(y*9),y*7.,66,5)*2.3-1.22,0,.9)+.35*ss(.56,.66,np.abs(y))*D.n2(u*5,y*9,67,4)   # torn foam streaks riding with us
def duct_mesh(f):
    p=camera(f)['pos']; t=float(tau(f)); fw=np.r_[np.arange(.004,.2,.003),np.geomspace(.2035,15.5,520)]; x=np.r_[p[0]-fw[::-1][-130:],p[0]+fw]; x=x[x<.9]; b=np.r_[np.arange(0,.2,.0032),np.geomspace(.2035,1.5,150)]; y=np.unique(np.clip(np.r_[p[1]-b,p[1]+b],-.70,.70)); X,Y=np.meshgrid(x,y,indexing='ij'); return np.stack([X,Y,duct_z(X,Y,t)],-1),len(x),len(y)
def soften(v,q,w,n=30,near=None): # rounds the torn sheets of the splash, as surface tension would; w = where (0..1). Taubin: smooths without shrinking
    k=np.flatnonzero((w>0)[q].any(1)); q=q[k]
    if not len(q): return v
    ix,inv=np.unique(q,return_inverse=True); inv=inv.reshape(-1,4); p=v[ix].astype(np.float64); ww=w[ix][:,None]; a=np.concatenate([inv[:,[0,1]],inv[:,[1,2]],inv[:,[2,3]],inv[:,[3,0]]]); c=np.maximum(np.bincount(a[:,0],minlength=len(ix))+np.bincount(a[:,1],minlength=len(ix)),1)[:,None]
    for i in range(n):
        for l in (.60,-.42): m=np.stack([np.bincount(a[:,0],p[a[:,1],j],len(ix))+np.bincount(a[:,1],p[a[:,0],j],len(ix)) for j in range(3)],1)/c; p=p+l*ww*(m-p)
    if near is not None and near.any(): # right in front of the lens a 2 cm grid shows: melt its spikes
        nw=(near*w)[ix][:,None]
        for i in range(16): m=np.stack([np.bincount(a[:,0],p[a[:,1],j],len(ix))+np.bincount(a[:,1],p[a[:,0],j],len(ix)) for j in range(3)],1)/c; p=p+.6*nw*(m-p)
    v=v.copy(); v[ix]=p; return v
def loose(v,q,w,vel): # small pieces of the mesh that have come away from the main body: -> faces to keep, and the drops they turn into (centre, radius, velocity)
    inn=(w>0)[q]; f=q[inn.all(1)]; k=np.flatnonzero(inn.all(1)); lab=np.arange(len(v)); lab[q[inn.any(1)&~inn.all(1)].ravel()]=-1; u=f.ravel()
    for i in range(300):
        o=lab[u].copy(); m=np.repeat(lab[f].min(1),4); np.minimum.at(lab,u,m); l=lab[u]; lab[u]=np.where(l>=0,lab[np.maximum(l,0)],-1)
        if (o==lab[u]).all(): break
    L_=lab[f[:,0]]; drop=np.zeros(len(q),bool); C_=[];R_=[];V_=[]
    for l in np.unique(L_[L_>=0]):
        g=f[L_==l]; ix=np.unique(g); c=v[ix].mean(0); d=v[g]-c; vol=abs(np.einsum('ij,ij->i',np.cross(d[:,0],d[:,1]),d[:,2]).sum()+np.einsum('ij,ij->i',np.cross(d[:,0],d[:,2]),d[:,3]).sum())/6; r=(vol*.75/np.pi)**(1/3)
        if r<.034: drop[k[L_==l]]=True; C_.append(c); R_.append(min(r,.0062)); V_.append(vel[ix].mean(0))      # a sheet that thin would already have broken into beads
    return ~drop,np.array(C_,np.float32).reshape(-1,3),np.array(R_,np.float32),np.array(V_,np.float32).reshape(-1,3)
def jet(f): # simulated surface, slid to the exact time and stitched to the two procedural sheets
    t=float(tau(f)); k=(t-L.T0)*48; n=JN
    if n==0 or k<0 or f>FP+4: return None
    i=int(np.clip(round(k),0,n-1)); z=np.load(f'{C}/jet/j{i:04d}.npz'); dt=t-float(z['t']); dt=np.clip(dt,-.03,.03); vel=z['vel'].astype(np.float32); v=z['v']+vel*dt; x,y=v[:,0],v[:,1]
    v=soften(v,z['q'],ss(.02,.10,v[:,2])*(v[:,0]>.12)*ss(1.9,1.2,t-TM),near=ss(1.0,.45,np.linalg.norm(v-eye(f),axis=1))); sh=ZW+.012-.5*L.G*(np.clip(v[:,0],0,None)/U)**2; hi=v[:,2]-sh; nr=ss(1.7,.8,np.linalg.norm(v-eye(f),axis=1))*ss(.05,.35,v[:,0])*(v[:,2]>.02); v[:,2]-=np.clip(hi,0,None)*.80*nr; x,y=v[:,0],v[:,1]; far=x>.05; keep,lc,lr,lv=loose(v,z['q'],(v[:,2]>.035)&(x>.15),vel); e=np.minimum(np.minimum(D.WX1-x,D.WY-np.abs(y)),9); w=np.maximum(ss(.75,.04,e),ss(1.0,2.1,np.hypot(x-1.95,y*1.05)))*far*(v[:,2]>-.35)   # the box walls slosh; open water does not
    if w.any(): j=np.flatnonzero(w>0); zz,_=sea.at(t)(x[j]-CUR*t,y[j]); am=amp(f)*(.55+.9*D.n2((x[j]-.5*t)*.13,y[j]*.13,61,3)+.35*(D.n2((x[j]-.3*t)*.9,y[j]*.55,62,3)-.5))*(1+CHOP(f)*np.exp(-((x[j]-2.9)**2+y[j]**2)/4.)); v[j,2]+=(zz*am+packets(x[j],y[j],f)-v[j,2])*w[j]
    inn=(x<=.05)&(v[:,2]>ZW-.16); wi=(ss(D.PJ+.55,D.PJ+.04,x)*inn); s=ss(45,57,f); wi=np.maximum(wi,(1-s)*inn); j=np.flatnonzero(wi>0); v[j,2]+=(duct_z(x[j],y[j],t)-v[j,2])*wi[j]
    b=z['b'][:,:3]; h=.03; o=np.array([L.X0,-L.YH,L.ZB]); n3=np.ceil((np.array([L.X1,L.YH,L.ZT])-o)/h).astype(int)+2; g=np.clip(((b-o)/h).astype(int),0,n3-1); H=np.bincount(np.ravel_multi_index(g.T,n3),weights=(z['b'][:,3]/.0006)**2,minlength=int(np.prod(n3))).reshape(n3).astype(np.float32)
    for ax in (0,1,2): H=(np.roll(H,1,ax)+2*H+np.roll(H,-1,ax))/4
    g=np.clip(((v-o)/h).astype(int),0,n3-1); H=np.maximum(H,np.roll(H,1,2)); foam=1-np.exp(-H[tuple(g.T)]/FOAMK); foam*=np.clip(e/.5,0,1)*far+(~far)*.25
    return dict(v=v,vel=vel,q=z['q'][keep],loose=(lc,lr,lv),foam=foam,d=z['d']+z['dv']*dt,dv=z['dv'],dn=z['dn'],b=z['b'],bv=z['bv'],dx=float(z['dx']),t=t)
UVK=.85; FOAMK=26.; JN=0; S={}
# ------------------------------------------------------------------ bubbles seen while we are under
def bubbles(f):
    """Bubbles carried down by the jet: a dense burst that rises past us after the plunge, over a steady thinning plume."""
    t=float(tau(f))-TP; g=np.random.default_rng(17); n=130000; m=150000; N=n+m; r=.00085*np.exp(g.normal(0,.55,N)); big=g.random(N)<.022; r=np.where(big,g.uniform(.0028,.0068,N),r); r=np.minimum(r,.007); ut=.10+.17*np.clip(r/.0012,0,1.4); ph=g.uniform(0,6.28,N); wz=.0045*np.clip(r/.001,0,1.6)
    born=g.exponential(.20,n)-.05; cl=g.integers(0,700,n); c=np.stack([np.interp(born+TP,_tt,_S[:,i]) for i in range(3)],1); p0=c+g.normal(size=(700,3))[cl]*np.array([.36,.30,.17])+g.normal(size=(n,3))*np.array([.05,.05,.05])+np.array([.18,0,.0]); p0[:,2]=np.minimum(p0[:,2],-.01-.05*g.random(n)); a=t-born; k=a>0; carry=np.stack([(U*.42)*g.uniform(.5,1.1,n),g.normal(0,.22,n),-1.5*g.uniform(.2,1,n)],1); p=p0+carry*(.16*(1-np.exp(-np.clip(a,0,9)/.16)))[:,None]; p[:,2]+=ut[:n]*a
    H=.95*g.random(m)**.6+.05; T=H/ut[n:]; cl=g.integers(0,420,m); cc=np.stack([1.6+g.gamma(3.,.62,420),g.normal(0,.55,420)],1)[cl]; a2=(t*1.+g.random(420)[cl]*9+g.exponential(.10,m))%np.maximum(T,.6); q=np.stack([cc[:,0]+g.normal(0,.07,m)*(1+a2)+.35*a2,cc[:,1]+g.normal(0,.07,m)*(1+a2),-H+ut[n:]*a2],1); p=np.concatenate([p,q]); a=np.r_[a,a2]; k=np.r_[k,np.ones(m,bool)]; p[:,0]+=wz*np.sin(a*31+ph)+CUR*a; p[:,1]+=wz*np.cos(a*27+ph*2)
    e=np.linalg.norm(p-camera(f)['pos'],axis=1); k&=(p[:,2]<-.004)&(e>r+.022)&(e<2.6); vel=np.stack([wz*31*np.cos(a*31+ph),-wz*27*np.sin(a*27+ph*2),ut],1)*_rate(f); return p[k],r[k],vel[k]
def foambits(f): # small rafts and single bubbles still floating near us after the boil
    g=np.random.default_rng(23); t=float(tau(f)); n=120; c=np.stack([g.uniform(-1.0,1.5,n),g.uniform(-1.1,1.1,n)],1); keep=np.hypot(c[:,0]*1.,c[:,1])>.13; c=c[keep]; m=np.maximum(1,(g.pareto(1.1,len(c))*2.2).astype(int)); m=np.minimum(m,26); life=g.uniform(5.0,11.,len(c)); P=[];Rr=[]
    base0=np.array([np.interp(TP+5.,_tt,_S[:,i]) for i in (0,1)]); 
    for i in range(len(c)):
        u=g.normal(size=2)*.006; rr=.0010+.0030*g.random(m[i])**2.; q=np.zeros((m[i],2))
        for b in range(1,m[i]): j=g.integers(0,b); a=g.uniform(0,6.28); q[b]=q[j]+np.array([math.cos(a),math.sin(a)])*(rr[b]+rr[j])*.93
        dead=life[i]*(.8+.4*g.random(m[i])); k=t<dead; P.append((base0+c[i]+q+(CUR*(t-TP-5)*np.array([1,0])+u*(t-TP-5)))[k]); Rr.append(rr[k])
    return np.concatenate(P),np.concatenate(Rr)
# ------------------------------------------------------------------ build and per-frame update
def build(K):
    global JN
    import bpy; c=bpy.context.scene.cycles; c.diffuse_bounces=2; c.glossy_bounces=4; c.max_bounces=11      # open air: more changes nothing
    S['K']=K; D.sky(K); S['time']=D.mist(K); D.bed(K); K.REED=D.reedmat(K); D.pipe(K,-17.4); D.flap(K); D.weed(K); S['time']+=D.CAU
    S['air']=D.bubble_mat(K); S['sea']=D.water_mat(K,'sea',region=lambda m,x,y,z:m.math('SUBTRACT',1.,m.math('MULTIPLY',S_node(m),D.box(m,x,y,D.WX0,D.WX1,D.WY)))); S['duct']=D.water_mat(K,'duct',duct=True,bump=(34.,.0032),region=lambda m,x,y,z:m.math('MAXIMUM',m.math('LESS_THAN',x,D.PJ),m.math('SUBTRACT',1.,S_node(m)))); S['jet']=D.water_mat(K,'jet',bump=(34.,.0032),region=lambda m,x,y,z:m.math('MULTIPLY',m.math('GREATER_THAN',x,D.PJ),m.math('MAXIMUM',m.math('LESS_THAN',x,D.WX0),m.math('MULTIPLY',D.box(m,x,y,-9,D.WX1,D.WY),m.math('GREATER_THAN',z,-.40)))))
    JN=len([p for p in os.listdir(C+'/jet') if p.startswith('j')]); e=eye(300); S['end']=e; g=np.random.default_rng(4); ring=lambda a0,sa,d0,sd,n:[(e[0]+d*math.cos(a),e[1]+d*math.sin(a)) for d,a in zip(d0+g.gamma(2.,sd,n),np.radians(a0+np.sign(a0)*g.gamma(1.6,sa,n)))]
    di=1.55+g.gamma(2.,1.35,210); az=np.radians(27+g.gamma(1.5,9.,210)); w=np.stack([e[0]+di*np.cos(az),e[1]+di*np.sin(az)],1); D.reeds(K,w,name='reeds'); di=g.uniform(13,24,170); az=np.radians(-27-g.gamma(1.6,5.,170)); w=np.stack([e[0]+di*np.cos(az),e[1]+di*np.sin(az)],1); D.reeds(K,w,seed=10,name='reeds_far',heads=22)
    D.reeds(K,np.array([e[0]-.10,e[1]+.86])+g.normal(0,1,(13,2))*np.array([.16,.13]),seed=14,name='reeds_near',h0=.75,h1=1.45); D.posts(K,jetty(e),e); S['feather']=D.feather(K); S['shafts']=D.shafts(K); S['birds']=[D.bird(K,f'bird{i}',i) for i in range(5)]; S['spout']=spout(K,e)
def jetty(e): # what is left of an old landing stage: two rows of piles running out towards the light, some gone, some broken low
    g=np.random.default_rng(6); P=[]
    for row,(y,x0,x1,h) in enumerate(((-1.72,3.5,60,.92),(-3.5,5.2,60,1.05))):
        x=x0; k=0
        while x<x1:
            u=g.random(); hh=h*g.uniform(.72,1.12)*(1 if u>.24 else .42); 
            if row==0 and k==0: hh=.40
            if not (k>1 and g.random()<.20): P.append((e[0]+x+g.normal(0,.08),e[1]+y+g.normal(0,.07),hh,g.uniform(.050,.070)))
            x+=g.uniform(1.55,2.15); k+=1
    return P
def level(x,y,f): # height of the water at points, everything included, for things that float
    t=float(tau(f)); gust=.55+.9*D.n2((x-.5*t)*.13,y*.13,61,3)+.35*(D.n2((x-.3*t)*.9,y*.55,62,3)-.5); z=sum(T.sample(x-CUR*t,y) for T in sea.at(t).tiles)*amp(f)*gust+packets(x,y,f)
    if f>=FD: d=droppos(); dt=t-float(tau(FD)); rr=np.hypot(x-d[0]-CUR*dt,y-d[1]); z=z+np.where(rr<1.1,rings(np.minimum(rr,1.15),dt),0)
    return z
def S_node(m): n=m.n('Value'); n.name='sim'; S.setdefault('simnodes',[]).append(n); return n
def spout(K,e): # one long reed leaf bowing in from the left above the lens, dew along it, the drop that ends the film at its tip
    d=droppos(); c=np.array([e[0]+(FD-300)/FPS*CUR,e[1],.036]); at=lambda az,el,r:np.array([c[0]+r*math.cos(math.radians(az)),c[1]+r*math.sin(math.radians(az)),c[2]+r*math.tan(math.radians(el))]); tip=np.array([d[0],d[1],.150]); g=np.random.default_rng(3)
    Q=np.array([at(98,33,.78),at(52,46,.47),at(15,37,.315),tip]); q=np.linspace(0,1,90); u=q[:,None]; P=(1-u)**3*Q[0]+3*u*(1-u)**2*Q[1]+3*u*u*(1-u)*Q[2]+u**3*Q[3]
    w=.0068*np.minimum(1,q*3+.6)*(1-q**3.2)+.0007; T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; hd=np.gradient(P[:,:2],axis=0); hd[60:]=hd[60]; sd=np.c_[hd[:,1],-hd[:,0],0*q]; sd-=T*(sd*T).sum(1)[:,None]; sd/=np.linalg.norm(sd,axis=1)[:,None]; up=np.cross(sd,T); tw=.55*np.sin(q*2.6)-.25; sd2=sd*np.cos(tw)[:,None]+up*np.sin(tw)[:,None]; up=np.cross(sd2,T); v=np.linspace(-1,1,9); V=P[:,None]+w[:,None,None]*(v[None,:,None]*sd2[:,None]+(.30*np.abs(v)-.10*(1-v*v))[None,:,None]*up[:,None]); V=V+up[:,None]*(.00012*np.cos(v*22))[None,:,None]; F=K.grid_faces(90,9); vs=[V.reshape(-1,3)]; fs=[F]; tt=[np.repeat(.10+.30*q**3,9)]; o=len(vs[0])
    s0=Q[0]; bb=np.linspace(0,1,40)[:,None]; st=s0+np.array([.02,.0,-.80])*(1-bb/.55)*(bb<.55)+np.array([.06,.05,.85])*((bb-.55)/.45)*(bb>=.55)+np.array([.05,-.03,0])*np.sin(bb*4.5)*(np.abs(bb-.55)**1.)*1.2; v2,f2=D.tubes(st[None],.0036,10); vs.append(v2); fs.append(f2+o); tt.append(np.full(len(v2),.5))
    p=[];r=[]      # dew: round beads standing on the blade, crowding along the edges and the midrib; a few hang below it
    for i in range(520):
        k=int(g.uniform(8,87) if g.random()<.45 else g.uniform(44,86)); a=float(np.clip(g.choice([-.86,0,.86],p=[.34,.30,.36])+g.normal(0,.12),-.96,.96)); rr=.00042*np.exp(g.exponential(.66)); rr=min(rr,.0023,.0005+.62*w[k]); sg=1. if g.random()<.72 else -1.; c0=P[k]+w[k]*(a*sd2[k]+(.30*abs(a)-.10*(1-a*a))*up[k])+up[k]*sg*rr*.78
        if all(np.linalg.norm(c0-b)>rr+s_ for b,s_ in zip(p,r)): p.append(c0); r.append(rr)
    K.points('dew',np.array(p),np.array(r),K.DROP); S['tip']=tip; return K.mesh('spout',np.concatenate(vs),np.concatenate(fs),K.REED,attrs=dict(tint=np.concatenate(tt)))
FS=int(next(f for f in range(int(FP)+25,220) if eye(f)[2]>.006))             # frame at which the eye breaks the surface
def put(K,name,v,f,mat,attrs,vel=None): # keep the object, renew its mesh
    o=S.get('o_'+name)
    if o is not None: K.remove(o)
    o=K.mesh(name,v,f,mat,attrs=dict(attrs,**({'velocity':vel} if vel is not None else {}))); S['o_'+name]=o; return o
def drop_obj(name):
    if S.get('o_'+name) is not None: S['K'].remove(S.pop('o_'+name))
def move(K,o,v): # straight-line rigid motion over the shutter, v in metres per frame
    o.animation_data_clear(); l=np.array(o.location)
    for j,k in ((0,-1),(1,0),(2,1)): o.location=l+np.asarray(v)*k; o.keyframe_insert('location',frame=j)
    [setattr(p,'interpolation','LINEAR') for fc in K.fcurves(o) for p in fc.keyframe_points]
def frame(K,f):
    import bpy; t=float(tau(f)); q=camera(f); e=q['pos']; [setattr(n.outputs[0],'default_value',f/FPS) for n in S['time']]
    fr=float(ss(FP-.6,FP+1.2,f)*(1-ss(FP+1,FP+13,f)))*.62; [setattr(n.outputs[0],'default_value',fr) for n in D.FROTH]; [setattr(n.outputs[0],'default_value',float(ss(219,239,f))) for n in D.CALM]
    for o in D.FLAP: o.animation_data_clear(); o.location=D.FH; [(setattr(o,'rotation_euler',(0,-math.radians(flap_deg(f+df)),0)),o.keyframe_insert('rotation_euler',frame=j)) for j,df in ((0,-1),(1,0),(2,1))]; [setattr(p_,'interpolation','LINEAR') for fc in K.fcurves(o) for p_ in fc.keyframe_points]
    op=float(ss(38,80,flap_deg(f))); [setattr(n.outputs[0],'default_value',1.7*(.02+.98*op)*(1-.62*float(ss(8,34,f)))) for n in D.CAUG]
    o,tm,gn=S['shafts']; o.hide_render=not FP+2<f<FP+54; tm.outputs[0].default_value=t; gn.outputs[0].default_value=.095*float(ss(FP+4,FP+14,f)*(1-ss(FP+40,FP+53,f)))
    for n_ in ('pipe','headwall','weed','flap','flap_back','flap_edge','pin','lugs','bolts'): # behind us for good: out of memory too
        if n_ in bpy.data.objects: bpy.data.objects[n_].hide_render=f>FM+14
    g=S.get('uv')
    if g is None: import mathutils; g=S['uv']=[K.light('AREA',(XIN-.1,0,ZC+.1),(XIN+6,0,ZC),0.,(.10,1.,.62),1.5,name='lamps behind us'),K.light('POINT',(XIN+.5,0,ZC+.4),None,0.,(.10,1.,.62),.3,name='lamps behind us')]; [(setattr(q_,'visible_camera',False),setattr(q_,'visible_glossy',False),setattr(q_,'visible_transmission',False)) for q_ in g]
    k_=float(ss(12,-26,f))**.8; g[0].data.energy=14.*k_*UVK; g[1].data.energy=1.2*k_*UVK; [setattr(q_,'hide_render',k_<=0) for q_ in g]      # the ultraviolet hall still shines in after us
    # water
    J=jet(f) if f>=44 else None; [setattr(n.outputs[0],'default_value',1. if J is not None else 0.) for n in S['simnodes']]
    V,rough,foam,nr,na=sea_mesh(K,f); put(K,'sea',V.reshape(-1,3),K.grid_faces(nr,na)[:,::-1],S['sea'],dict(rough=rough.ravel(),foam=foam.ravel(),flow=V.reshape(-1,3)-np.array([.45*t,0,0])))
    if f<FP+4: V,nx,ny=duct_mesh(f); o=put(K,'duct',V.reshape(-1,3),K.grid_faces(nx,ny)[:,::-1],S['duct'],dict(rough=np.zeros(nx*ny),foam=ductfoam(V,t).ravel(),flow=V.reshape(-1,3)-np.array([U*t,0,0]))); move(K,o,(U*_rate(f)/FPS,0,0))
    else: drop_obj('duct')
    if J is not None:
        r=_rate(f); fl=J['v']-np.array([U*t,0,0])*(J['v'][:,:1]<1.)-np.array([.45*t,0,0])*(J['v'][:,:1]>=1.); put(K,'jet',J['v'],J['q'],S['jet'],dict(rough=np.zeros(len(J['v'])),foam=J['foam'],flow=fl),J['vel']*r); (S['o_jet'].modifiers.new('fine','SUBSURF'),[setattr(S['o_jet'].modifiers['fine'],k_,1) for k_ in ('levels','render_levels')]) if f>FM-8 else None; drop_obj('spray'); drop_obj('foamb')
        ok=np.linalg.norm(J['d']-e,axis=1)>.20      # nothing between the lens and the light: a drop that close is only a smear
        if ok.any(): S['o_spray']=K.points('spray',J['d'][ok],(J['dx']*(.20+.05*np.sqrt(J['dn'])))[ok],K.DROP,J['dv'][ok]*r)
        drop_obj('beads'); lc,lr,lv=J['loose']; ok=np.linalg.norm(lc-e,axis=1)>.20; lc,lr,lv=lc[ok],lr[ok],lv[ok]
        if len(lc): S['o_beads']=K.points('beads',lc,lr,K.DROP,lv*r)
        b=J['b']; k=(b[:,4]>0)&(b[:,0]>.1); S['o_foamb']=K.points('foamb',b[k,:3],b[k,3],K.BUB,J['bv'][k]*r)
    else: [drop_obj(n) for n in ('jet','spray','foamb','beads')]
    drop_obj('air'); drop_obj('rafts'); drop_obj('bead')
    if FP<f<FP+58:
        p,r,v=bubbles(f)
        if len(p): S['o_air']=K.points('air',p,r,S['air'],v)
    if FP+45<f<290:
        p,r=foambits(f); zz=sum(T.sample(p[:,0]-CUR*t,p[:,1]) for T in sea.at(t).tiles)*amp(f)*(.55+.9*D.n2((p[:,0]-.5*t)*.13,p[:,1]*.13,61,3)+.35*(D.n2((p[:,0]-.3*t)*.9,p[:,1]*.55,62,3)-.5))+packets(p[:,0],p[:,1],f); k=np.hypot(p[:,0]-e[0],p[:,1]-e[1])>.10; S['o_rafts']=K.points('rafts',np.c_[p,zz+r*.12][k],r[k],K.BUB)
    if f>150: # hanging bead: swells, trembles, lets go
        h=S['tip'].copy(); a=float(tau(FD))-t; T=math.sqrt(2*(h[2]-.004)/L.G); fall=max(0.,T-a)
        if f<FD: R0=.0032*min(1,.45+(f-150)/200); z=h[2]-R0*.75-.5*L.G*fall**2; S['o_bead']=K.points('bead',np.array([[h[0],h[1],z]]),np.array([R0]),K.DROP,np.array([[0,0,-L.G*fall*_rate(f)]]))
    if f>FP+30: # the feather lies on the water beside us and turns slowly
        dt=(f-FD)/FPS; lp=np.array([S['end'][0]+.325+dt*(CUR-.011),S['end'][1]-.030+dt*.005]); h=.018; z0,zx,zy=[float(level(np.array([lp[0]+a]),np.array([lp[1]+b]),f)[0]) for a,b in ((0,0),(h,0),(0,h))]; from mathutils import Matrix,Vector; n=Vector((-(zx-z0)/h,-(zy-z0)/h,1)).normalized(); yaw=math.radians(112+(f-FD)*.09); xa=Vector((math.cos(yaw),math.sin(yaw),0)); xa=(xa-n*xa.dot(n)).normalized(); o=S['feather']; o.location=(lp[0],lp[1],z0-.0004); o.rotation_euler=Matrix((xa,n.cross(xa),n)).transposed().to_euler()
    S['feather'].hide_render=not f>FP+30
    for i,o in enumerate(S['birds']): # five gulls far off in a loose line, crossing in front of the sun; some beat, some glide
        a=math.radians(SUN_AZ+(243-f)*.082-[0,1.5,2.7,4.6,6.0][i]+.25*math.sin(f*.013+i*2)); el=math.radians(5.35+[0,.55,.20,.95,.50][i]+.30*math.sin(f*.017+i*1.7)+(f-243)*.004); r=[78,84,80,92,88][i]; o.location=(r*math.cos(a),r*math.sin(a),r*math.tan(el)); o.rotation_euler=(math.radians(8*math.sin(f*.03+i)),0,a-math.pi/2-.30); gl=float(ss(-.25,.35,math.sin(f*.045+i*2.3))); v=D.bird_shape(t*2*math.pi*(2.5+.2*i)+i*2.1)*gl+D.bird_shape(.45)*(1-gl); o.data.vertices.foreach_set('co',(v*1.15).astype(np.float32).ravel()); o.data.update()
